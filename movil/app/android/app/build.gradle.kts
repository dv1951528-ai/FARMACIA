plugins {
    id("com.android.application")
    id("kotlin-android")
    // The Flutter Gradle Plugin must be applied after the Android and Kotlin Gradle plugins.
    id("dev.flutter.flutter-gradle-plugin")
}

android {
    namespace = "com.example.farmaceutica_mobile"
    compileSdk = flutter.compileSdkVersion
    ndkVersion = flutter.ndkVersion

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = JavaVersion.VERSION_17.toString()
    }

    defaultConfig {
        // TODO: Specify your own unique Application ID (https://developer.android.com/studio/build/application-id.html).
        applicationId = "com.example.farmaceutica_mobile"
        // You can update the following values to match your application needs.
        // For more information, see: https://flutter.dev/to/review-gradle-config.
        minSdk = flutter.minSdkVersion
        targetSdk = flutter.targetSdkVersion
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    buildTypes {
        release {
            // TODO: Add your own signing config for the release build.
            // Signing with the debug keys for now, so `flutter run --release` works.
            signingConfig = signingConfigs.getByName("debug")
        }
    }
}

flutter {
    source = "../.."
}

// Every APK embeds the current web UI, including future screens and actions.
val bundleFarmaCareUi by tasks.registering(Exec::class) {
    // movil/ (contiene scripts/) y la app React en ../web/frontend
    val repository = rootDir.parentFile.parentFile
    val webApp = repository.resolve("../web/frontend")
    workingDir = repository
    commandLine("node", "scripts/build-mobile-ui.mjs")
    inputs.dir(webApp.resolve("src"))
    inputs.file(webApp.resolve("index.html"))
    inputs.file(webApp.resolve("package-lock.json"))
    inputs.file(repository.resolve("scripts/build-mobile-ui.mjs"))
    outputs.dir(repository.resolve("app/assets/site"))
}
tasks.configureEach {
    if (name.startsWith("compileFlutterBuild")) dependsOn(bundleFarmaCareUi)
}
