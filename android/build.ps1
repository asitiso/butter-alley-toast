param([string]$SdkRoot=$env:ANDROID_SDK_ROOT,[string]$JdkRoot=$env:JAVA_HOME)
$ErrorActionPreference='Stop'
$root=Split-Path $PSScriptRoot -Parent
$platform=Join-Path $SdkRoot 'platforms/android-35/android.jar'
$tools=(Get-ChildItem (Join-Path $SdkRoot 'build-tools') -Directory | Where-Object Name -Match '^35\.' | Sort-Object Name -Descending | Select-Object -First 1).FullName
if (!(Test-Path $platform) -or !(Test-Path "$JdkRoot/bin/javac.exe") -or !$tools) {throw 'Android SDK 35, build-tools 35.x and JDK 17 are required.'}
$env:JAVA_HOME=$JdkRoot
$env:Path="$JdkRoot/bin;$env:Path"
$buildName="butter-alley-build-"+[Guid]::NewGuid()
$work=Join-Path $env:TEMP $buildName
$res="$work/res/drawable-nodpi"
New-Item -ItemType Directory -Force $res,"$work/classes","$work/dex","$root/release" | Out-Null
function RunTool($exe,[string[]]$arguments) { & $exe @arguments; if($LASTEXITCODE -ne 0){throw "$exe exited $LASTEXITCODE"} }
try {
Copy-Item -LiteralPath "$root/game/art/icon.png" -Destination "$res/icon.png"
Copy-Item -LiteralPath $platform -Destination "$work/android.jar"
Copy-Item -LiteralPath "$PSScriptRoot/AndroidManifest.xml" -Destination $work
Copy-Item -LiteralPath "$root/game" -Recurse -Destination "$work/assets"
Push-Location -LiteralPath $work
try {
    RunTool "$tools/aapt2.exe" @('compile','--dir','res','-o','res.zip')
    RunTool "$tools/aapt2.exe" @('link','-o','base.apk','-I','android.jar','--manifest','AndroidManifest.xml','-R','res.zip')
} finally { Pop-Location }
RunTool "$JdkRoot/bin/javac.exe" @('-encoding','UTF-8','--release','8','-classpath',$platform,'-d',"$work/classes","$PSScriptRoot/BakeryActivity.java")
RunTool "$JdkRoot/bin/jar.exe" @('cf',"$work/code.jar",'-C',"$work/classes",'.')
RunTool "$JdkRoot/bin/java.exe" @('-cp',"$tools/lib/d8.jar",'com.android.tools.r8.D8','--lib',$platform,'--min-api','29','--output',"$work/dex","$work/code.jar")
RunTool "$JdkRoot/bin/jar.exe" @('uMf',"$work/base.apk",'-C',"$work/dex",'classes.dex','-C',$work,'assets')
Push-Location -LiteralPath $work
try { RunTool "$tools/zipalign.exe" @('-f','4','base.apk','aligned.apk') } finally { Pop-Location }
$keyPath=Join-Path $env:USERPROFILE '.android/debug.keystore'
if(!(Test-Path $keyPath)){
    New-Item -Force -ItemType Directory (Split-Path $keyPath) | Out-Null
    RunTool "$JdkRoot/bin/keytool.exe" @('-genkeypair','-keystore',$keyPath,'-storepass','android','-alias','androiddebugkey','-keypass','android','-keyalg','RSA','-keysize','2048','-validity','10000','-dname','CN=Android Debug,O=Android,C=US')
}
$apk="$root/release/ButterAlleyToast.apk"
RunTool "$JdkRoot/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'sign','--ks',$keyPath,'--ks-key-alias','androiddebugkey','--ks-pass','pass:android','--key-pass','pass:android','--v4-signing-enabled','false','--out',$apk,"$work/aligned.apk")
RunTool "$JdkRoot/bin/java.exe" @('-jar',"$tools/lib/apksigner.jar",'verify','--verbose',$apk)
Write-Output $apk
} finally {
    $actual=(Resolve-Path -LiteralPath $work).Path
    $expected=[IO.Path]::GetFullPath((Join-Path ([IO.Path]::GetTempPath()) $buildName))
    if($actual -eq $expected) { Remove-Item -LiteralPath $actual -Recurse -Force }
}
