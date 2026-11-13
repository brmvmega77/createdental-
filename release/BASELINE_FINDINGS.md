# Проверки исходной версии — 14 ноября 2026

Снимок работающего сайта: `712c95d8d6c9628ee190adcd49bc65a992a7a225`. Исходные локальная и серверная рабочие папки и серверный Git-индекс сохранены.

Найден и исправлен путь импорта общего модуля чата в `technician.js`, несовместимый с Node. Без исправления новый запуск серверных зависимостей завершался ошибкой; работающий процесс мог продолжать обслуживать сайт за счёт уже загруженного кода.

После исправления полный существующий набор дал 110 тестов: 100 успешных, 10 падений. Это не зелёный выпуск. Часть тестов ожидает старую логику CAD и маршрутов, остальные требуют отдельного разбора бизнес-правил. Их нельзя механически переписать под текущий результат.

Падают:

- CAD requires the assigned modeler and a doctor decision
- clinic cart removes the first saved or current service without deleting siblings
- different restorations keep independent teeth in either selection order
- quality returns reopen the right role and block employee quality bypasses
- HTTP regression: digital and analog routes, scoped visibility, conflicts, edits and rework
- work edits synchronize commercial lines without duplicating delivery, salary or siblings
- HTTP grouping protects clinic/staff scopes, independent CAD/QC, aggregate delivery, edits and restart
- analog non-restoration work starts with preprod
- category one services follow CAM
- HTTP: agreed totals, reassignment, QC guards, Telegram conflicts, positions and deadline edits

Новые проверки возможностей и защиты выпуска проходят отдельно. Установка контроллера фиксирует существующее состояние; следующие обычные выпуски требуют полного зелёного результата и пока заблокированы перечисленными падениями.

Защита основной ветки GitHub не считается включённой только из-за наличия YAML. Её состояние нужно подтверждать отдельно. Секреты и рабочие данные не включались в исходный снимок и не должны попадать в Git или пакеты выпуска.
