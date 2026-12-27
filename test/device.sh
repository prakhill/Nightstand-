#!/bin/bash
# Starts a virtual device and runs test/phone.py on it. device.sh <name> <system image> <hardware profile> <WxH> <density> [punch]
# -gpu guest: Android draws by itself. The emulator's own software graphics chip (SwiftShader) frees memory twice and dies on its own.
name=$1 img=$2 hw=$3 size=$4 dens=$5
echo 'KERNEL=="kvm", GROUP="kvm", MODE="0666", OPTIONS+="static_node=kvm"' | sudo tee /etc/udev/rules.d/99-kvm.rules
sudo udevadm control --reload-rules; sudo udevadm trigger --name-match=kvm
for i in 1 2 3 4; do (yes || true) | sdkmanager "$img" emulator platform-tools >/dev/null && break; [ $i = 4 ] && exit 1; echo "The download broke off, once more"; sleep 10; done
export ANDROID_AVD_HOME=$HOME/avd; mkdir -p "$ANDROID_AVD_HOME"
for try in 1 2; do
  echo no | avdmanager create avd --force -n "$name" -k "$img" -d "$hw" -p "$ANDROID_AVD_HOME/$name.avd"
  nohup emulator -avd "$name" -no-window -no-audio -no-boot-anim -no-snapshot -wipe-data -gpu guest -memory 3072 > emu.log 2>&1 &
  timeout 500 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' || { tail -40 emu.log; exit 1; }
  adb shell wm size "$size"; adb shell wm density "$dens"
  [ -n "$6" ] && { adb shell cmd overlay enable com.android.internal.display.cutout.emulation.hole || true; }
  sleep 60 # Google Play Services restarts itself once after the first start and closes other apps with it
  rm -rf shots up; python3 -u test/phone.py | tee phone.log; code=${PIPESTATUS[0]}; cp phone.log shots/ || true
  # only a virtual device that died by itself gets a second go; anything the app did wrong fails at once
  grep -q 'the virtual device died' phone.log && [ $try = 1 ] || exit $code
  pkill -9 -f qemu-system; adb kill-server; sleep 5
done
