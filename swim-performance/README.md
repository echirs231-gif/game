# SWIM PERFORMANCE

Персональная система подготовки пловца: план на 20 недель, Technical Lab, Live Training,
аналитика, Nutrition Center, Recovery и профиль. Работает офлайн, все данные хранятся на устройстве.

## Структура
- `www/` — приложение (HTML/CSS/JS без фреймворков, ES-модули)
  - `js/store.js` — единое хранилище данных (localStorage), видео тренера — IndexedDB (`js/media.js`)
  - `js/plan.js` — расчёт недель, этапов, облегчённых недель, объёмов
  - `js/data/` — шаблоны тренировок, библиотека техники, база продуктов, образовательные материалы
  - `js/views/` — разделы приложения
- `android/` — Android-проект (Capacitor 7)

## Запуск в браузере
```
python3 -m http.server 8080 -d www
```

## Сборка APK
Нужны JDK 21 и Android SDK (platform 35).
```
npm install
npx cap sync android
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```
