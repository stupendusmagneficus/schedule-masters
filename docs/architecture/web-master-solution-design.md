# Solution Design: web-кабинет мастера

Дата: 2026-12-02. База: `origin/main` `912a2f3`. Статус: предложение, требует решения владельца.
Требования: [web-master-brd.md](../product/web-master-brd.md) (ID `WEB-BR-xxx`).
Решение о платформе: [next-platform-decision.md](../product/next-platform-decision.md).

Обозначения: **[факт]** — проверено в коде (путь указан), **[допущение]**, **[рекомендация]**.
Пути `src/...` относительны к `apps/mobile/`.

## 1. Исходное состояние (факты из кода)

| Факт | Где |
| --- | --- |
| Expo-приложение мастера уже собирается в статический web | `apps/mobile/package.json` → `"build": "expo export --platform web"`; зависимости `react-native-web 0.21.2`, `react-dom 19.2.3` |
| Supabase-клиент с PKCE, на web — `localStorage`, на native — SecureStore | `src/lib/supabase.ts`, `src/lib/platformStorage.ts` |
| Web-callback обрабатывается и очищается из URL; на web нет `AppState`-refresh (браузер сам) | `src/features/auth/useAuthSession.ts:21,84` |
| Web-redirect допускает только локальный origin или явный `EXPO_PUBLIC_AUTH_REDIRECT_URL` | `src/features/auth/authRedirect.ts:16-30` |
| `EXPO_PUBLIC_*` читаются литерально (исправление F-001 аудита) | `src/config/env.ts` |
| Навигация — состояние, не URL; единый экран с 5 вкладками и модалками | `src/screens/DashboardScreen.tsx:100` (`activeTab`), 885 строк |
| Крупные экраны | `CalendarTab.tsx` 1033, `FinancesTab.tsx` 615, `WeekCalendar.tsx` 598, `MonthCalendar.tsx` 579 строк |
| Нет адаптации под ширину: ни одного `useWindowDimensions`, нет обработчиков клавиатуры | поиск по `src/` |
| `Alert.alert` на web — пустая заглушка react-native-web (`class Alert { static alert() {} }`) | используется в `WaitingListModal.tsx:230`, `ServiceCatalogModal.tsx:110`, `CustomersTab.tsx:144,162`, `CustomerListRow.tsx:117` → на web архивирование услуги и удаление из листа ожидания **не открывают подтверждение и не выполняются** |
| Платформенные ветки уже применяются через `.web.ts` | `src/features/appointments/shareFreeSlotsImage.web.ts` |
| Дата — свой `CalendarDatePickerSheet` на iOS/web, время на web — `<input type=time>` | `src/components/DateTimePickerField.tsx:66-130` |
| Realtime — один канал на workspace, инвалидация ресурсов по таблицам | `src/features/realtime/workspaceChanges.ts:72` |
| Загрузка месяца, недели, дня — кеши диапазонов | `src/features/calendar/calendarRangeCache.ts`, `calendarMonthCache.ts`, `useCalendarData.ts` |
| Загрузка дня считается на клиенте | `src/features/calendar/calendarWorkload.ts` (пороги 30/70 %) |
| Логика данных — чистый TS + supabase-js в `src/features/*`, без RN-импортов в большинстве файлов [допущение по выборке; проверить при выносе] | `features/appointments/manualBooking.ts`, `features/availability/*.ts`, `features/finance/financeReport.ts` |
| Playwright: 26 тестов `mobile-web.spec.ts` (демо/без backend, Desktop Chrome с узким viewport) и 6 real-backend спецификаций | `playwright.mobile.config.ts`, `playwright.real-backend.config.ts` |
| Booking web — Next 16.4.6, без CSP | `apps/booking-web/package.json`, `apps/booking-web/next.config.ts` |
| Auth redirect allowlist локально | `supabase/config.toml:5-11` |

## 2. Варианты

### A. Десктопная раскладка того же Expo-приложения (react-native-web)

Добавить в `apps/mobile` «оболочку» для ширины ≥ 1024 px: боковую навигацию, рабочую
область и контекстную панель; новые десктопные компоненты (месяц-планировщик, сетка
недели с drag, master-detail клиентов); web-адаптеры (URL, клавиатура, подтверждения)
через `.web.ts(x)`. Логика `src/features/*` и хуки переиспользуются без изменений.

### B. Новый Next.js-кабинет `apps/master-web`

Отдельное web-приложение на Next.js (как `apps/booking-web`), общие пакеты `@schedule-app/*`.
Требует вынести логику мастера из `apps/mobile/src/features/*` в новый пакет
(например `packages/master-core`) и переписать весь UI в DOM.

### C. Гибрид

A сейчас; параллельно при каждом касании выносить чистую логику из `src/features/*`
в `packages/` — чтобы переход на B, если понадобится, не начинался с нуля.

### Сравнение

| Критерий | A: Expo web | B: Next.js | C: гибрид |
| --- | --- | --- | --- |
| Переиспользование | ~100 % логики и хуков, ~60 % UI (формы, модалки, карточки) [допущение] | Только пакеты; ~40 RPC-обёрток и хуков переносить; UI 0 % | Как A + постепенный вынос |
| Объём MVP | 5.5–7.5 нед | 10–14 нед | 6.5–8.5 нед |
| Расхождение iOS/web | Минимальное: одна кодовая база, исправление сразу в обоих | Две реализации каждого экрана | Минимальное |
| Десктоп-UX (drag, клавиатура, hover, контекстное меню) | Возможно, но через web-only файлы и DOM-события поверх RNW; риск в drag | Нативно для DOM, богатая экосистема | Как A |
| Доступность | RNW даёт роли и фокус; сложные виджеты (grid, drag) требуют ручной ARIA | Полный контроль DOM | Как A |
| Размер бандла | Больше (RN-слой, иконки) — нужен бюджет | Меньше, SSR/статик | Как A |
| Маршрутизация | Нет; добавить URL-синхронизацию | App Router из коробки | Как A |
| Тесты | Существующий Playwright-набор и real-backend конфиг расширяются | Новый набор | Как A |
| Риск | Потолок RNW для сложной сетки | Сроки, двойная поддержка | Дисциплина выноса |

### Рекомендация

**[рекомендация] Вариант C с A как реализацией:** одна кодовая база `apps/mobile`,
десктопная оболочка и web-only компоненты; чистая логика выносится в пакеты только
там, где её трогаем. **Критерии выхода в B** (пересмотреть, если сработает любой):
drag-and-drop в неделе не достигает 60 fps / WCAG 2.5.7 за 1 неделю прототипа;
бюджет JS > 900 КБ gzip без возможности сокращения; web-специфичный код > 30 %
`apps/mobile/src`.

Почему не Expo Router сейчас: миграция навигации затронет iOS-пилот накануне
TestFlight. Достаточно тонкой URL-синхронизации на web (§4). Expo Router — кандидат
на v2 для обеих платформ.

## 3. Архитектура

```mermaid
flowchart LR
  subgraph Browser["Браузер мастера (≥1024 px)"]
    Shell["DesktopShell<br/>навигация · рабочая область · панель"]
    Url["webLocation.web.ts<br/>URL ⇄ состояние"]
    Keys["useShortcuts.web.ts"]
    Confirm["confirmAction(.web).ts<br/>ConfirmDialog"]
    Screens["MonthPlanner · WeekGrid · TodayDesk<br/>CustomersSplit · FinancesDesk"]
    Shared["Существующие хуки и компоненты<br/>src/features/* · src/components/*"]
    Shell --> Screens --> Shared
    Shell --> Url
    Shell --> Keys
    Screens --> Confirm
  end
  subgraph Packages["packages/*"]
    Api["@schedule-app/api<br/>createSupabaseClient, типы"]
    I18n["@schedule-app/i18n"]
    Dom["@schedule-app/domain · validation"]
    An["@schedule-app/analytics"]
  end
  Shared --> Api & I18n & Dom & An
  subgraph Supabase["Supabase (EU)"]
    Auth["Auth (PKCE)"]
    Rpc["Postgres RPC<br/>RLS · SECURITY DEFINER"]
    RT["Realtime"]
  end
  Api --> Auth & Rpc
  Shared --> RT
  Host["Статический хостинг<br/>app.&lt;домен&gt;"] --> Browser
  iOS["iOS-приложение<br/>(тот же код, native)"] --> Auth & Rpc & RT
  BW["apps/booking-web<br/>клиенты"] --> Rpc
```

Правила зависимостей не меняются (`docs/architecture/monorepo.md`): `apps/mobile`
зависит от пакетов; web-only код живёт в `apps/mobile/src` рядом с native-версией через
суффикс `.web.tsx`; booking-web не импортируется.

## 4. Маршруты и экраны

URL синхронизируется с состоянием `DashboardScreen` только на web (адаптер
`src/lib/webLocation.web.ts`; на native — no-op). Hash-маршруты не нужны: хостинг
отдаёт `index.html` для любого пути (SPA fallback).

| URL | Экран (≥ 1024 px) | Существующая основа |
| --- | --- | --- |
| `/` → `/today` | TodayDesk: день + запросы + ближайший визит | `screens/dashboard/TodayTab.tsx` |
| `/calendar/month/2027-01` | MonthPlanner | `MonthCalendar.tsx`, `features/calendar/monthCalendar.ts`, `calendarWorkload.ts` |
| `/calendar/week/2027-01-11` | WeekGrid с drag | `WeekCalendar.tsx`, `features/calendar/weekCalendar.ts` |
| `/calendar/day/2027-01-12` | Day (как сейчас, шире) | `DayTimeline.tsx` |
| `/customers`, `/customers/:id` | CustomersSplit (список + карточка) | `CustomersTab.tsx`, `features/customers/*` |
| `/finances?from=…&to=…` | FinancesDesk | `FinancesTab.tsx`, `features/finance/*` |
| `/profile`, `/profile/services` | Профиль, каталог | `ProfileTab.tsx`, `ServiceCatalogModal.tsx` |
| `/auth/callback` | Обработка PKCE | `features/auth/authRedirect.ts` |

Идентификаторы в URL — только дата и UUID клиента; имена, телефоны и email в URL
не попадают (BRD §9).

## 5. Десктопные раскладки

**Каркас (`DesktopShell`)**: слева навигация 5 пунктов + «Новая запись» (240 px,
сворачивается до иконок), центр — рабочая область, справа — контекстная панель 360–420 px
(детали визита, форма записи, массовые действия), закрывается `Esc`. Модалки
`FullscreenModal` на десктопе рендерятся в панели — один компонент, разная обёртка.

**MonthPlanner (WEB-BR-010…016)**: сетка 7×(5–6) на всю высоту; в ячейке — часы или
«выходной», N визитов, полоса загрузки с текстом (`low/medium/high` из
`calendarWorkload.ts`), иконка исключения. Выделение: клик, Shift, Ctrl/Cmd, клик по
номеру недели; модель выделения — чистая функция `features/calendar/dateSelection.ts`
с тестом. Панель выделения: «Рабочий (часы)», «Выходной», «Сбросить к графику».
Сводка месяца над сеткой.

**WeekGrid (WEB-BR-021…025)**: 7 колонок × часы рабочего диапазона, шаг сетки 15 мин.
Drag реализуется на pointer events в `WeekGrid.web.tsx`: оптимистичное перемещение
«призрака», на drop — `reschedule_master_appointment`, при ошибке — откат и сообщение.
Альтернатива без мыши (WCAG 2.5.7): фокус на визите → `M` → список окон из
`get_master_reschedule_slots`. Пустая клетка → панель «Запись / Пауза».

**Командная строка и клавиши (WEB-BR-028, 030)**: `useShortcuts.web.ts` на `keydown`
документа, игнорирует события из полей ввода. `N` запись, `T` сегодня, `D/W/M` вид,
`←/→` период, `/` поиск клиента, `Esc`, `?` справка. `Cmd/Ctrl+K` — C (после MVP).

**Подтверждения**: `confirmAction.ts` (native — `Alert.alert`) и `confirmAction.web.ts`
(свой `ConfirmDialog` в стиле `DESIGN.md`); заменить 5 прямых вызовов `Alert.alert`.
Это также исправляет текущий дефект мобильного web.

## 6. Доступ к данным

Новых таблиц не нужно. Все вызовы идут через существующие RPC (RLS + SECURITY DEFINER)
и несколько прямых чтений, уже используемых в iOS.

| Задача | Существующие RPC / таблицы | Где в коде |
| --- | --- | --- |
| Workspace, услуги, недельный график | `workspaces`, `workspace_members`, `services`, `availability_rules` (select под RLS) | `features/workspace/workspaceLoader.ts` |
| Визиты диапазона | `list_master_appointments(workspace, from, to)` | `features/appointments/manualBooking.ts` |
| Исключения дат | select `availability_date_overrides`; `set_master_availability_date_override`, `set_master_availability_date_overrides` (bulk, kind `closed`/`modified`, время начала/конца), `clear_master_availability_date_override` | `features/availability/dateOverrides.ts:172-232` |
| Недельный график | `set_master_weekly_availability` | `features/availability/weeklySchedule.ts:65` |
| Паузы | `list/create/update/delete_master_availability_block` | `features/availability/personalBlocks.ts` |
| Запись | `get_master_available_slots_for_services`, `create_master_booking_with_services`, `create_master_recurring_bookings`, `preview_master_recurring_bookings` | `features/appointments/manualBooking.ts` |
| Перенос | `get_master_reschedule_slots`, `reschedule_master_appointment(workspace, appointment, starts_at)` | `features/appointments/rescheduleAppointment.ts`; SQL `20261124000300_master_reschedule.sql:269` |
| Отмена / статус / оплата | `set_appointment_status`, `list_master_appointment_series_future`, `cancel_master_appointment_series_future`, `set_master_appointment_paid_amount` | `features/appointments/manualBooking.ts:264,376` |
| Запросы | `list_master_pending_booking_requests`, `move_booking_request_to_waiting_list` | `features/bookingRequests/bookingRequests.ts` |
| Клиенты | `list_master_customer_directory`, `get_master_customer_profile`, `list_master_customer_history`, `set_master_appointment_note`, `anonymize_master_customer` | `features/customers/*` |
| Финансы | `get_master_finance_report` | `features/finance/financeReport.ts` |
| Свободные окна | `list_master_shareable_free_slots`, `get_master_month_available_slots` | `features/appointments/*` |
| Аккаунт | `delete_my_account` | `features/account/deleteAccount.ts` |

**Возможные новые RPC** (решать по замерам, не заранее):

| RPC | Зачем | Когда нужен |
| --- | --- | --- |
| `clear_master_availability_date_overrides(workspace, dates[])` | «Сбросить к графику» для выделения одной транзакцией (WEB-BR-012) | Сразу в S1: сейчас есть только одиночный `clear_…` — цикл из N вызовов не атомарен |
| Пауза в `set_master_availability_date_overrides` или `create_master_availability_blocks` (bulk) | «Рабочий день 9–17 с паузой 12–13» для 10 дат одним запросом | S1, если владелец подтвердит паузу в массовом действии; иначе пауза отдельно |
| `get_master_month_overview(workspace, month)` → по дню: открыт, часы, занято минут, визитов, ожидаемая сумма | Ускорить месяц и сводку WEB-BR-016 | Только если клиентский расчёт `calendarWorkload.ts` + `list_master_appointments` на месяц > 1 с |

Каждый новый RPC — миграция с `revoke … from public, anon`, `grant … to authenticated`,
проверкой `is_workspace_member`, integration-тестом в `packages/api/src/*.integration.test.ts`
и обновлением `database.types.ts`.

## 7. Auth на web

- Поток: email + пароль (`signInWithPassword`), подтверждение и восстановление — PKCE
  (`flowType: "pkce"`, `src/lib/supabase.ts`), обмен кода в `completeAuthCallback`.
- Сессия: `localStorage` через `platformStorage` (`src/lib/platformStorage.ts`);
  supabase-js сам обновляет токен на web.
- Конфигурация сборки: `EXPO_PUBLIC_AUTH_REDIRECT_URL=https://app.<домен>/auth/callback`
  (без неё `authRedirect.ts` для не-локального origin вернёт native-схему — письмо не
  откроет web).
- Hosted Supabase Auth → URL Configuration, добавить: `https://app.<домен>/auth/callback`;
  для preview-деплоев — точный URL ветки или отдельный Supabase-проект (не `**` на
  чужой домен).
- Шаблоны писем (`supabase/templates/`) не меняются: ссылка строится из `redirectTo`.

## 8. Realtime и согласованность

- Тот же канал `workspace-data:<id>` (`workspaceChanges.ts`) и та же карта инвалидации.
- На `visibilitychange` → видимо: перезагрузить ресурсы активного вида (аналог
  foreground-refresh на iOS).
- Оптимистичные изменения только для drag; источник истины — ответ RPC. Конфликт
  (визит изменён в iOS) → перезагрузка диапазона и сообщение (WEB-BR-071).

## 9. Хостинг и домен

| Вариант | Стоимость | Условия | Вывод |
| --- | --- | --- | --- |
| Vercel Hobby | 0 | Только личное некоммерческое использование ([Terms](https://vercel.com/terms), [Fair use](https://vercel.com/docs/limits/fair-use-guidelines)) | **Не подходит**. Тот же риск уже есть у booking web (`chvilio-web.vercel.app`) |
| Vercel Pro | ≈ 20 $/мес за участника (не перепроверено) | Коммерческое использование разрешено | Подходит; один провайдер для обоих сайтов |
| Cloudflare Pages Free | 0 | Статика без лимита запросов, 500 сборок/мес ([limits](https://developers.cloudflare.com/pages/platform/limits)); условия коммерческого использования **не проверены** по ToS | **[рекомендация]** для статического кабинета после проверки ToS; заголовки через `_headers` |

Кабинет — чистая статика (`expo export --platform web` → `dist/`), серверных функций
не нужно. Домен: `app.<домен>` для кабинета, корень/`book.` — booking web. Домен нужен
и для писем (Resend), поэтому покупка — общий блокер.

## 10. Безопасность

| Угроза | Мера |
| --- | --- |
| XSS → кража сессии из `localStorage` | Строгая CSP: `default-src 'self'; script-src 'self'; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co <analytics-host>; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. RNW генерирует inline-стили — `'unsafe-inline'` только для стилей. Проверить, что `expo export` не требует `unsafe-eval` |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| Утечка через Referer | `Referrer-Policy: strict-origin-when-cross-origin`; ссылки клиента не в URL |
| Привилегии | Только publishable key; запреты в SQL (RLS, `is_workspace_member`) — как в iOS; web не добавляет серверного кода |
| Сессия на общем компьютере | «Выйти» на видном месте; refresh-token rotation в Supabase включён (проверить на hosted); опционально «не запоминать» → `sessionStorage` (v1) |
| Зависимости | `yarn npm audit` в CI; обновления Expo/RNW вместе с iOS |
| HSTS | `Strict-Transport-Security: max-age=31536000; includeSubDomains` после подтверждения домена |

## 11. Аналитика и приватность

- Тот же `@schedule-app/analytics` (`src/lib/analytics.ts`). Сейчас тип допускает
  только `"mobile" | "web"` (`packages/analytics/src/index.ts:58`), а `"web"` уже занят
  booking web (`apps/booking-web/src/lib/analytics.ts:17`). Для метрик BRD §11 добавить
  значение `"master-web"` (или разрешённое свойство `surface`) в контракт событий.
- Новые события (без PII): `web_session_started`, `month_bulk_applied {days}`,
  `appointment_dragged {result}`, `shortcut_used {key}`. Обновить
  `docs/analytics/event-contract.md`.
- Не отправлять: имена, телефоны, email, заметки, полные URL с параметрами.
- Cookie-баннер не нужен, если аналитика без cookies/идентификаторов на устройстве;
  иначе — согласие до инициализации (решение владельца).

## 12. Тестирование

| Уровень | Что | Где |
| --- | --- | --- |
| Unit | Выделение дат, URL ⇄ состояние, расчёт drop-времени (снап к 15 мин, таймзона Europe/Prague, DST), сокращения | colocated `*.test.ts` рядом с модулями |
| Integration | Новые RPC (bulk clear, bulk pause, overview): права, RLS, атомарность, визиты не удаляются | `packages/api/src/*.integration.test.ts` на локальном Supabase |
| E2E демо | Новый проект `desktop` в `playwright.mobile.config.ts` (viewport 1280×800, 1440×900) — раскладка, выделение месяца, клавиши, подтверждения | `tests/e2e/desktop-web.spec.ts` |
| E2E real-backend | Вход → массовое закрытие → booking web не показывает окна; drag-перенос; отмена серии; realtime из второго контекста | `tests/e2e/real-desktop-*.spec.ts` в `playwright.real-backend.config.ts` |
| Доступность | axe-core в E2E на каждом экране; ручная проверка VoiceOver/NVDA для WeekGrid | Playwright + чек-лист |
| Производительность | Lighthouse CI на `dist/` (LCP, бандл); трассировка drag на 200 визитах | CI job |
| Регрессия iOS | Существующие 26 мобильных тестов при ≤ 1023 px остаются зелёными | `mobile-web.spec.ts` |

## 13. Миграция и выкатка

1. **S0 (1–1.5 нед).** Адаптеры `confirmAction`, `webLocation`, `DesktopShell` за
   брейкпоинтом; env/redirect; хостинг + домен; CSP; pilot-health проверяет web-домен.
   Выкатка на `app.<домен>` без анонса, доступ — пилотные мастера.
2. **S1 (1.5–2 нед).** MonthPlanner + bulk RPC. Приёмка с женой владельца на её
   реальном месяце.
3. **S2 (2–3 нед).** WeekGrid с drag (первые 3 дня — прототип с критерием выхода в B),
   панель записи/визита, клавиши.
4. **S3 (1 нед).** Клиенты master-detail, финансы.
5. **v1 (+3–4 нед).** Паритет: онбординг, недельный график, серия, лист ожидания,
   профиль/услуги, удаление аккаунта, CSV.

Флаги не нужны: десктопная оболочка включается шириной; откат — redeploy
предыдущей статики. Миграции БД — только аддитивные RPC через
`.github/workflows/deploy-backend.yml`, совместимые с текущим iOS.

**Сумма MVP: 5.5–7.5 недель** работы одного разработчика; v1 ещё 3–4 недели.
Для варианта B (сравнение): 10–14 недель MVP.

## 14. Риски

| Риск | Вероятность | Влияние | Митигация |
| --- | --- | --- | --- |
| Drag на react-native-web медленный или недоступный | Средняя | Высокое | Прототип 3 дня; pointer events в `.web.tsx`; клавиатурная альтернатива; критерий выхода в B |
| Десктопные компоненты раздуют `apps/mobile` | Средняя | Среднее | Отдельная папка `src/screens/desktop/`, лимит 400 строк на файл (`AGENTS.md`) |
| Регрессия iOS из-за общих изменений | Средняя | Высокое | Брейкпоинт и `.web` суффиксы; мобильные E2E + TestFlight smoke перед merge |
| Большой бандл (иконки, RN) | Средняя | Среднее | Бюджет в CI; подмножество иконок |
| Хостинг на Vercel Hobby нарушает условия | Высокая | Среднее | Cloudflare Pages или Pro до внешнего пилота |
| XSS через `localStorage`-сессию | Низкая | Высокое | CSP, нет `dangerouslySetInnerHTML`, ревью зависимостей |
| Массовые изменения неатомарны | Средняя (сейчас для clear) | Среднее | Bulk RPC в S1 |
| Таймзона браузера ≠ workspace | Средняя | Высокое | Все расчёты от `workspace.timezone`, тесты DST |

## 15. Открытые технические вопросы

1. Подтвердить по ToS Cloudflare коммерческое использование Free-плана или выбрать Vercel Pro.
2. Паузу в массовом действии — расширять существующий bulk RPC или отдельный bulk для блоков?
3. Нужна ли «не запоминать меня» (sessionStorage) в MVP?
4. Expo Router для обеих платформ — в v2 или никогда?
5. Отдельный Supabase-проект для preview-деплоев или только локальный backend?
