---
title: "\U0001F9EA Gunakan scrcpy v3.2 untuk Mirror Android: Cara Efektif Menguji Kerentanan Browser di android"
date: '2025-05-13T01:51:07.198Z'
slug: >-
  gunakan-scrcpy-v32-untuk-mirror-android-cara-efektif-menguji-kerentanan-browser-di-android
tags:
  - bountytipsbrowser
coverImage: >-
  https://cdn.hashnode.com/res/hashnode/image/upload/v1747101018024/f47deec5-7e63-4b1b-a957-da4739c58eba.png
---
Buat kamu para bug hunter atau peneliti keamanan yang sering menguji kerentanan di **browser Android**, pasti tahu betapa repotnya harus bolak-balik antara komputer dan HP. Untungnya, ada tool open-source yang sangat ringan dan powerful: **scrcpy**.

Dengan **scrcpy**, kamu bisa mengontrol layar Android langsung dari komputer **tanpa root** dan **tanpa delay besar**, sangat cocok untuk membuat PoC atau uji eksploit secara langsung.

## 📦 Download scrcpy v3.2 untuk Windows

➡️ [Download di GitHub (v3.2)](https://github.com/Genymobile/scrcpy/releases/tag/v3.2)

1. Scroll ke bawah dan download file:
    
    * `scrcpy-win64-v3.2.zip`
        
2. Ekstrak ZIP ke folder mana saja.
    

## 🔧 Setup dan Penggunaan

### 🔹 1. Aktifkan USB Debugging di Android:

* Buka **Settings &gt; About phone &gt; Tap “Build number” 7 kali** untuk aktifkan Developer Mode.
    
* Masuk ke **Developer options &gt; aktifkan USB debugging**.
    

### 🔹 2. Hubungkan Android ke PC via kabel USB

Pastikan prompt “Allow USB Debugging” muncul dan kamu klik **Allow**.

### 🔹 3. Jalankan `scrcpy.exe` di folder hasil ekstrak

HP kamu akan langsung muncul di layar komputer, dan kamu bisa:

* Klik, ketik, scroll seperti HP biasa
    
* Drag APK dari PC ke layar untuk install
    
* Copy-paste teks antar perangkat
