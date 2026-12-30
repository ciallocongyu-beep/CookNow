param(
    [string]$BuildTools=$env:BT,
    [string]$AndroidJar=$env:ANDROID_JAR,
    [string]$KeyStore=""
)
$ErrorActionPreference="Stop"
function Invoke-KitchenTool {
    param([string]$Tool)
    & $Tool @args
    if ($LASTEXITCODE -ne 0) {throw "Failed ($LASTEXITCODE): $Tool"}
}
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if(!$BuildTools) {$BuildTools=Join-Path $env:ANDROID_HOME 'build-tools/35.0.0'}
    if(!$AndroidJar) {$AndroidJar=Join-Path $env:ANDROID_HOME 'platforms/android-36/android.jar'}
    if(!(Test-Path $AndroidJar) -or !(Test-Path "$BuildTools/aapt2.exe")){throw "Android tools not found. See README.md."}
    Invoke-KitchenTool node tools/build.mjs
    $temp=Join-Path 'dist' ('android-'+[Guid]::NewGuid().ToString('N').Substring(0,8))
    New-Item -ItemType Directory -Path "$temp/classes","$temp/dex" -Force | Out-Null
    Invoke-KitchenTool javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$AndroidJar" -classpath "$BuildTools/core-lambda-stubs.jar" -d "$temp/classes" android/MainActivity.java
    Invoke-KitchenTool jar cf "$temp/app.jar" -C "$temp/classes" .
    Invoke-KitchenTool java -cp "$BuildTools/lib/d8.jar" com.android.tools.r8.D8 --min-api 26 --lib "$AndroidJar" --output "$temp/dex" "$temp/app.jar"
    Invoke-KitchenTool "$BuildTools/aapt2.exe" compile --dir android/res -o "$temp/res.zip"
    New-Item -ItemType Directory -Path "$temp/offline" -Force | Out-Null
    Copy-Item -LiteralPath 'dist/CookNow.html' -Destination "$temp/offline/index.html"
    Invoke-KitchenTool "$BuildTools/aapt2.exe" link -o "$temp/base.apk" -I "$AndroidJar" --manifest android/AndroidManifest.xml -A "$temp/offline" "$temp/res.zip"
    Invoke-KitchenTool jar uf "$temp/base.apk" -C "$temp/dex" classes.dex
    Invoke-KitchenTool "$BuildTools/zipalign.exe" -f -p 4 "$temp/base.apk" "$temp/aligned.apk"
    if(!$KeyStore){
        New-Item -ItemType Directory -Path '.local' -Force | Out-Null
        $KeyStore='.local/preview.p12'
        if(!(Test-Path $KeyStore)){
            Invoke-KitchenTool keytool -genkeypair -alias kitchen -keyalg RSA -keysize 3072 -keystore $KeyStore -storetype PKCS12 -storepass android -keypass android -validity 3650 -dname 'CN=Local Kitchen Preview'
        }
        $pass='pass:android'
    } else {
        if(!$env:COOK_KEY_PASSWORD) {throw 'Set COOK_KEY_PASSWORD for your own signing key.'}
        $pass='env:COOK_KEY_PASSWORD'
    }
    Invoke-KitchenTool java -jar "$BuildTools/lib/apksigner.jar" sign --ks "$KeyStore" --ks-pass "$pass" --out dist/CookNow.apk "$temp/aligned.apk"
    Invoke-KitchenTool java -jar "$BuildTools/lib/apksigner.jar" verify --verbose dist/CookNow.apk
    Invoke-KitchenTool "$BuildTools/zipalign.exe" -c 4 dist/CookNow.apk
    Write-Output 'Ready: dist/CookNow.apk'
} finally {Pop-Location}
