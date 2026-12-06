#!/usr/bin/env node
/**
 * Keeps the Android build working on machines that do not have JDK 17 installed.
 *
 * React Native's Gradle plugin hard-codes `jvmToolchain(17)` for every module, so
 * Gradle tries to download a JDK 17 toolchain when only JDK 21+ is present. On a
 * slow connection that download can take hours, and with toolchain
 * auto-provisioning disabled the build fails outright.
 *
 * This script rewrites those toolchain requests to the JDK that is actually
 * installed. It is a no-op when JDK 17 is available, and it is idempotent.
 *
 * Runs automatically via the `postinstall` npm hook.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

// Files that request a JDK 17 toolchain.
const TOOLCHAIN_FILES = [
  'node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/build.gradle.kts',
  'node_modules/@react-native/gradle-plugin/settings-plugin/build.gradle.kts',
  'node_modules/@react-native/gradle-plugin/shared/build.gradle.kts',
  'node_modules/@react-native/gradle-plugin/shared-testutil/build.gradle.kts',
  'node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/src/main/kotlin/com/facebook/react/utils/JdkConfiguratorUtils.kt',
  'node_modules/expo-modules-core/android/ExpoModulesCorePlugin.gradle',
];

function javaMajorVersion(javaHome) {
  const executable = path.join(javaHome, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
  if (!fs.existsSync(executable)) return null;

  try {
    // `java -version` writes to stderr, so both streams have to be inspected.
    const result = spawnSync(executable, ['-version'], { encoding: 'utf8' });
    const output = `${result.stdout || ''}\n${result.stderr || ''}`;
    const match = /version "(\d+)/.exec(output);
    return match ? Number(match[1]) : null;
  } catch {
    return null;
  }
}

function resolveJdkMajorVersion() {
  const candidates = [
    process.env.JAVA_HOME,
    'C:/Program Files/Eclipse Adoptium/jdk-21.0.12.101-hotspot',
    'C:/Program Files/Java/jdk-23',
  ].filter(Boolean);

  for (const candidate of candidates) {
    const major = javaMajorVersion(candidate);
    if (major) return major;
  }

  return null;
}

function main() {
  const major = resolveJdkMajorVersion();

  if (!major) {
    console.log('[patch-android-toolchain] No local JDK found, skipping.');
    return;
  }

  if (major === 17) {
    console.log('[patch-android-toolchain] JDK 17 detected, no patching needed.');
    return;
  }

  let patched = 0;

  for (const relativePath of TOOLCHAIN_FILES) {
    const file = path.join(ROOT, relativePath);
    if (!fs.existsSync(file)) continue;

    const original = fs.readFileSync(file, 'utf8');
    const updated = original.replace(/jvmToolchain\(17\)/g, `jvmToolchain(${major})`);

    if (updated !== original) {
      fs.writeFileSync(file, updated);
      patched += 1;
      console.log(`[patch-android-toolchain] ${relativePath} -> JDK ${major}`);
    }
  }

  // The generated Android project must also know where the JDK lives, otherwise
  // Gradle refuses to auto-provision a toolchain.
  const gradleProperties = path.join(ROOT, 'android', 'gradle.properties');
  if (fs.existsSync(gradleProperties)) {
    const contents = fs.readFileSync(gradleProperties, 'utf8');
    const javaHome = process.env.JAVA_HOME || 'C:/Program Files/Eclipse Adoptium/jdk-21.0.12.101-hotspot';

    if (!contents.includes('org.gradle.java.installations.paths')) {
      fs.appendFileSync(
        gradleProperties,
        `\norg.gradle.java.installations.paths=${javaHome.replace(/\\/g, '/')}\n` +
          'org.gradle.java.installations.auto-download=false\n'
      );
      console.log('[patch-android-toolchain] android/gradle.properties updated with local JDK.');
    }
  }

  if (patched === 0) {
    console.log('[patch-android-toolchain] Everything already up to date.');
  }
}

main();
