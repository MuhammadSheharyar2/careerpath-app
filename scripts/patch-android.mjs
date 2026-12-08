// Adds the "com.careerpath.app://login-callback" deep link to the Android app,
// so Google login can return to the app after the browser sign-in.
// Run after `npx cap add android` (the GitHub workflow does this for you).
import fs from 'fs';

const file = 'android/app/src/main/AndroidManifest.xml';
if (!fs.existsSync(file)) {
  console.error(`${file} not found. Run "npx cap add android" first.`);
  process.exit(1);
}

let xml = fs.readFileSync(file, 'utf8');

// Camera permission: lets the "Take Photo" button open the camera inside the app
if (!xml.includes('android.permission.CAMERA')) {
  xml = xml.replace('<application', '<uses-permission android:name="android.permission.CAMERA" />\n    <uses-feature android:name="android.hardware.camera" android:required="false" />\n\n    <application');
  fs.writeFileSync(file, xml);
  console.log('Added camera permission to AndroidManifest.xml');
}

if (xml.includes('android:host="login-callback"')) {
  console.log('Deep link already present.');
  process.exit(0);
}

const filter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.careerpath.app" android:host="login-callback" />
            </intent-filter>
        </activity>`;

xml = xml.replace('</activity>', filter);
fs.writeFileSync(file, xml);
console.log('Added Google login deep link to AndroidManifest.xml');
