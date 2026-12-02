# Solution Design: web-кабинет мастера

Дата: 2026-12-02. База: `origin/main` `912a2f3`. Статус: вариант B (отдельное Next.js-приложение) — рекомендация после ответов владельца 2026-12-02, ждёт подтверждения в PR.
Требования: [web-master-brd.md](../product/web-master-brd.md) (ID `WEB-BR-xxx`).
Решение о платформе: [next-platform-decision.md](../product/next-platform-decision.md).

Обозначения: **[факт]** — проверено в коде (путь указан), **[допущение]**, **[рекомендация]**.
Пути `src/...` относительны к `apps/mobile/`.

**Ответы владельца (2026-12-02), повлиявшие на решение:** у жены Mac и iPhone; неделя
с перетаскиванием входит в MVP; Android и Google Play пока не трогаем; наблюдение за
работой в Altegio переносится во вторую часть анализа; хостинг — самый дешёвый
допустимый вариант.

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
| Логика данных — чистый TS + supabase-js: из 73 `.ts`-файлов `src/features/*` и `src/hooks/*` (без тестов) только 6 импортируют `react-native`; в хуках `useCalendarData`, `useBookingRequests`, `useWaitingList` это только `AppState` | `grep -l react-native` по `src/features`, `src/hooks` |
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
`packages/master-core` и написать десктопный UI на DOM.

### C. Гибрид

A сейчас; параллельно при каждом касании выносить чистую логику из `src/features/*`
в `packages/` — чтобы переход на B, если понадобится, не начинался с нуля.

### Сравнение

| Критерий | A: Expo web | B: Next.js | C: гибрид |
| --- | --- | --- | --- |
| Переиспользование | ~100 % логики и хуков, ~60 % UI (формы, модалки, карточки) [допущение] | Логика выносится в `master-core` (RN-зависимость — только `AppState`, §1); UI десктопных экранов новый в обоих вариантах, формы — заново | Как A + постепенный вынос |
| Объём MVP | 5.5–7.5 нед + риск перетаскивания | 7–9 нед (пересчитано после проверки переносимости логики) | 6.5–8.5 нед |
| Расхождение iOS/web | Минимальное: одна кодовая база, исправление сразу в обоих | Две реализации каждого экрана | Минимальное |
| Десктоп-UX (drag, клавиатура, hover, контекстное меню) | Возможно, но через web-only файлы и DOM-события поверх RNW; риск в drag | Нативно для DOM, богатая экосистема | Как A |
| Доступность | RNW даёт роли и фокус; сложные виджеты (grid, drag) требуют ручной ARIA | Полный контроль DOM | Как A |
| Размер бандла | Больше (RN-слой, иконки) — нужен бюджет | Меньше, SSR/статик | Как A |
| Маршрутизация | Нет; добавить URL-синхронизацию | App Router из коробки | Как A |
| Тесты | Существующий Playwright-набор и real-backend конфиг расширяются | Новый набор | Как A |
| Риск | Потолок RNW для сложной сетки | Сроки, двойная поддержка | Дисциплина выноса |

### Рекомендация

**[рекомендация] Вариант B: отдельное Next.js-приложение `apps/master-web`.**
Первая версия документа рекомендовала A. Ответы владельца меняют баланс:

1. **Перетаскивание обязательно в MVP.** На DOM это решённая задача: готовые
   библиотеки с клавиатурной альтернативой и ARIA (WCAG 2.5.7). На react-native-web
   это главный неизвестный риск A, который пришлось бы закрывать прототипом.
2. **Целевая среда — только браузер на Mac.** Десктопные экраны (месяц-планировщик,
   неделя с перетаскиванием, список клиентов с карточкой рядом) — новые в обоих
   вариантах; мобильный UI для них не переиспользуется. Общими остаются формы и
   модалки (запись, услуга, исключение даты) — это главная цена B.
3. **iOS-пилот не задевается.** TestFlight ещё не запущен; в A каждое десктопное
   изменение идёт через общие экраны iOS. В B iOS меняется только при выносе логики.
4. **Логика переносится дёшево.** RN-зависимость в данных — только `AppState`
   (см. §1). Вынос в `packages/master-core` с внедрением «приложение снова видно»
   (`AppState` на iOS, `visibilitychange` в браузере).
5. **В репозитории уже есть Next 16** (`apps/booking-web`): сборка, линт, Playwright,
   Vercel/CI знакомы.

Цена B: две реализации форм (запись, перенос, отмена, пауза, услуга) и двойная
поддержка новых функций. Оценка MVP 7–9 недель против 5.5–7.5 у A, но без риска
«перетаскивание не получилось на RNW» и без регрессий iOS. Вариант A остаётся
запасным, если владелец решит экономить сроки и откажется от перетаскивания.

Мобильный браузер (≤ 1023 px) по-прежнему обслуживает Expo-web из `apps/mobile`;
`master-web` рассчитан на ширину ≥ 1024 px и на узком экране предлагает iOS-приложение.

## 3. Архитектура

```mermaid
flowchart LR
  subgraph Browser["Браузер мастера на Mac (≥1024 px)"]
    Shell["apps/master-web<br/>Next.js, статический экспорт<br/>навигация · рабочая область · панель"]
    Screens["MonthPlanner · WeekGrid (drag) · TodayDesk<br/>CustomersSplit · FinancesDesk"]
    Shell --> Screens
  end
  subgraph Packages["packages/*"]
    Core["@schedule-app/master-core (новый)<br/>RPC-обёртки, кеши диапазонов,<br/>расчёт загрузки, realtime-инвалидация"]
    Api["@schedule-app/api<br/>createSupabaseClient, типы"]
    I18n["@schedule-app/i18n"]
    Dom["@schedule-app/domain · validation"]
    An["@schedule-app/analytics"]
  end
  Screens --> Core --> Api
  Screens --> I18n & Dom & An
  iOS["apps/mobile<br/>iOS + мобильный web"] --> Core
  subgraph Supabase["Supabase (EU)"]
    Auth["Auth (PKCE)"]
    Rpc["Postgres RPC<br/>RLS · SECURITY DEFINER"]
    RT["Realtime"]
  end
  Api --> Auth & Rpc
  Core --> RT
  Host["Статический хостинг<br/>app.&lt;домен&gt;"] --> Browser
  BW["apps/booking-web<br/>клиенты"] --> Rpc
```

Правила зависимостей (`docs/architecture/monorepo.md`): приложения зависят от пакетов,
не друг от друга. `master-core` не импортирует `react-native` и `next`; платформа
передаёт ему Supabase-клиент и подписку «приложение снова активно». Вынос делается
по одному модулю с переносом его тестов, iOS переключается на пакет в том же PR.

## 4. Маршруты и экраны

Next.js App Router, статический экспорт (серверного кода нет, данные идут из браузера
в Supabase, как в iOS). Дата и вид — в search params, а не в динамических сегментах:
статический экспорт не генерирует страницу под каждую дату. Перед реализацией сверить
с документацией установленной версии Next (`node_modules/next/dist/docs/`).
Колонка «Основа» — модули `apps/mobile`, логика которых переезжает в `master-core`;
UI пишется заново.

| URL | Экран (≥ 1024 px) | Основа |
| --- | --- | --- |
| `/` → `/today` | TodayDesk: день + запросы + ближайший визит | `screens/dashboard/TodayTab.tsx` |
| `/calendar?view=month&date=2027-01` | MonthPlanner | `MonthCalendar.tsx`, `features/calendar/monthCalendar.ts`, `calendarWorkload.ts` |
| `/calendar?view=week&date=2027-01-11` | WeekGrid с drag | `WeekCalendar.tsx`, `features/calendar/weekCalendar.ts` |
| `/calendar?view=day&date=2027-01-12` | Day (как сейчас, шире) | `DayTimeline.tsx` |
| `/customers`, `/customers?id=…` | CustomersSplit (список + карточка) | `CustomersTab.tsx`, `features/customers/*` |
| `/finances?from=…&to=…` | FinancesDesk | `FinancesTab.tsx`, `features/finance/*` |
| `/profile`, `/profile/services` | Профиль, каталог | `ProfileTab.tsx`, `ServiceCatalogModal.tsx` |
| `/auth/callback` | Обработка PKCE | `features/auth/authRedirect.ts` |

Идентификаторы в URL — только дата и UUID клиента; имена, телефоны и email в URL
не попадают (BRD §9).

## 5. Десктопные раскладки

**Каркас (`DesktopShell`)**: слева навигация 5 пунктов + «Новая запись» (240 px,
сворачивается до иконок), центр — рабочая область, справа — контекстная панель 360–420 px
(детали визита, форма записи, массовые действия), закрывается `Esc`. Формы пишутся
заново на DOM; валидация и расчёты берутся из `@schedule-app/validation` и `master-core`.

**MonthPlanner (WEB-BR-010…016)**: сетка 7×(5–6) на всю высоту; в ячейке — часы или
«выходной», N визитов, полоса загрузки с текстом (`low/medium/high` из
`calendarWorkload.ts`), иконка исключения. Выделение: клик, Shift, Ctrl/Cmd, клик по
номеру недели; модель выделения — чистая функция `features/calendar/dateSelection.ts`
с тестом. Панель выделения: «Рабочий (часы)», «Выходной», «Сбросить к графику».
Сводка месяца над сеткой.

**WeekGrid (WEB-BR-021…025)**: 7 колонок × часы рабочего диапазона, шаг сетки 15 мин.
Перетаскивание — на библиотеке с клавиатурным сенсором и ARIA-объявлениями (кандидат —
`@dnd-kit/core`; выбор и размер бандла фиксируются в S2): оптимистичное перемещение
«призрака», на drop — `reschedule_master_appointment`, при ошибке — откат и сообщение.
Альтернатива без мыши (WCAG 2.5.7): фокус на визите → `M` → список окон из
`get_master_reschedule_slots`. Пустая клетка → панель «Запись / Пауза».

**Командная строка и клавиши (WEB-BR-028, 030)**: `useShortcuts.ts` на `keydown`
документа, игнорирует события из полей ввода. `N` запись, `T` сегодня, `D/W/M` вид,
`←/→` период, `/` поиск клиента, `Esc`, `?` справка. `Cmd/Ctrl+K` — C (после MVP).

**Подтверждения**: свой `ConfirmDialog` на `<dialog>` в стиле `DESIGN.md`. Дефект
мобильного web (`Alert.alert` — пустая заглушка, §1) исправляется отдельно в
`apps/mobile` и не блокирует кабинет.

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
- Сессия: `localStorage` (хранилище supabase-js по умолчанию в браузере); supabase-js
  сам обновляет токен.
- Конфигурация сборки: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `NEXT_PUBLIC_AUTH_REDIRECT_URL=https://app.<домен>/auth/callback`; чтение — литералами,
  как после исправления F-001 в `apps/mobile/src/config/env.ts`.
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
| Vercel Hobby | 0 | Только личное некоммерческое использование ([Terms](https://vercel.com/terms), [Fair use](https://vercel.com/docs/limits/fair-use-guidelines)) | Годится для семейного пилота, **не** для внешнего. Тот же риск у booking web (`chvilio-web.vercel.app`) |
| Vercel Pro | 20 $/мес (≈ 240 $/год): платформа + 1 место, viewer-места бесплатны ([Pro plan](https://vercel.com/docs/plans/pro-plan)) | Коммерческое использование разрешено | Самый простой путь: оба сайта у одного провайдера, без переноса |
| Cloudflare Pages Free | 0; 500 сборок/мес, статика без лимита запросов ([limits](https://developers.cloudflare.com/pages/platform/limits), [static Next.js](https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/)) | Запрета коммерческого использования в найденных материалах нет, но ToS **не прочитаны** | **[рекомендация]** для минимальных расходов: кабинет — чистая статика |

**[рекомендация] Минимум расходов:** `master-web` сразу на Cloudflare Pages Free;
booking web переносится туда же до внешнего пилота, если его сборка тоже статическая
(проверить: `apps/booking-web/next.config.ts` сейчас без `output: "export"`). До этого
семейный пилот живёт на Vercel Hobby. Перед внешним пилотом — прочитать ToS
Cloudflare; если они запрещают коммерческое использование Free — Vercel Pro.

Домен: `.cz` у чешского регистратора — порядка сотен крон в год [допущение, цены не
сверялись]; Cloudflare Registrar `.cz`, вероятно, не продаёт [не проверено], DNS при этом
можно держать в Cloudflare бесплатно. `app.<домен>` — кабинет, корень или `book.` —
booking web. Домен нужен и для писем (Resend), поэтому покупка — общий блокер внешнего
пилота.

## 10. Безопасность

| Угроза | Мера |
| --- | --- |
| XSS → кража сессии из `localStorage` | Строгая CSP: `default-src 'self'; script-src 'self'; connect-src 'self' https://<project>.supabase.co wss://<project>.supabase.co <analytics-host>; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`. `'unsafe-inline'` для стилей — только если его требует выбранный способ стилизации; проверить, что сборка Next не требует `unsafe-eval`. Заголовки — через `_headers` (Cloudflare) или `vercel.json` |
| Clickjacking | `frame-ancestors 'none'`, `X-Frame-Options: DENY` |
| Утечка через Referer | `Referrer-Policy: strict-origin-when-cross-origin`; ссылки клиента не в URL |
| Привилегии | Только publishable key; запреты в SQL (RLS, `is_workspace_member`) — как в iOS; web не добавляет серверного кода |
| Сессия на общем компьютере | «Выйти» на видном месте; refresh-token rotation в Supabase включён (проверить на hosted); опционально «не запоминать» → `sessionStorage` (v1) |
| Зависимости | `yarn npm audit` в CI; библиотека перетаскивания — единственная новая UI-зависимость MVP |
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
| E2E демо | Новый Playwright-конфиг для `master-web` (viewport 1280×800, 1440×900; Chromium и WebKit — у жены Safari на Mac) — раскладка, выделение месяца, клавиши, подтверждения | `tests/e2e/master-web.spec.ts` |
| E2E real-backend | Вход → массовое закрытие → booking web не показывает окна; drag-перенос; отмена серии; realtime из второго контекста | `tests/e2e/real-desktop-*.spec.ts` в `playwright.real-backend.config.ts` |
| Доступность | axe-core в E2E на каждом экране; ручная проверка VoiceOver/NVDA для WeekGrid | Playwright + чек-лист |
| Производительность | Lighthouse CI на `dist/` (LCP, бандл); трассировка drag на 200 визитах | CI job |
| Регрессия iOS | Вынос логики в `master-core`: тесты модулей переезжают вместе с кодом; 26 тестов `mobile-web.spec.ts` и real-backend остаются зелёными | CI |

## 13. Миграция и выкатка

1. **S0 (1.5–2 нед).** `packages/master-core`: вынос RPC-обёрток, кешей диапазонов,
   расчёта загрузки и realtime-инвалидации из `apps/mobile/src/features/*` (iOS
   переключается на пакет в тех же PR). Каркас `apps/master-web`: вход, восстановление
   пароля, callback, навигация, CSP, хостинг, CI-сборка. Выкатка на `app.<домен>` (или
   временный адрес хостинга) без анонса.
2. **S1 (1.5–2 нед).** MonthPlanner + bulk RPC. Приёмка с женой владельца на её
   реальном месяце.
3. **S2 (2–2.5 нед).** WeekGrid с перетаскиванием, панель записи/визита (запись,
   перенос, отмена, пауза), клавиши.
4. **S3 (1–1.5 нед).** Клиенты (список + карточка), финансы.
5. **v1 (+4–5 нед).** Паритет: онбординг, недельный график, серия, лист ожидания,
   профиль/услуги, удаление аккаунта, CSV.

Флаги не нужны: новое приложение на своём адресе; откат — redeploy предыдущей
статики. Миграции БД — только аддитивные RPC через
`.github/workflows/deploy-backend.yml`, совместимые с текущим iOS.

**Сумма MVP: 7–9 недель** работы одного разработчика с ИИ-ассистентом; v1 ещё 4–5
недель. Для варианта A (сравнение): 5.5–7.5 недель MVP с риском перетаскивания на RNW.

## 14. Риски

| Риск | Вероятность | Влияние | Митигация |
| --- | --- | --- | --- |
| Расхождение форм и правил iOS/web (две реализации) | Высокая | Среднее | Правила и валидация только в `master-core`/`validation`; real-backend E2E на одни и те же RPC для обеих платформ |
| Регрессия iOS при выносе логики | Средняя | Высокое | Вынос по одному модулю, тесты переезжают с кодом; мобильные E2E + TestFlight smoke перед merge |
| Перетаскивание медленное на месяце с 200 визитами | Низкая | Среднее | Замер в S2; виртуализация недели не нужна (7 колонок) |
| Расхождение дизайна с iOS | Средняя | Низкое | Токены из `DESIGN.md` в CSS-переменных |
| Хостинг на Vercel Hobby нарушает условия | Высокая | Среднее | Cloudflare Pages или Pro до внешнего пилота |
| XSS через `localStorage`-сессию | Низкая | Высокое | CSP, нет `dangerouslySetInnerHTML`, ревью зависимостей |
| Массовые изменения неатомарны | Средняя (сейчас для clear) | Среднее | Bulk RPC в S1 |
| Таймзона браузера ≠ workspace | Средняя | Высокое | Все расчёты от `workspace.timezone`, тесты DST |

## 15. Открытые технические вопросы

1. Подтвердить по ToS Cloudflare коммерческое использование Free-плана (до внешнего пилота) или выбрать Vercel Pro.
2. Может ли booking web собираться статически и переехать на тот же хостинг?
3. Паузу в массовом действии — расширять существующий bulk RPC или отдельный bulk для блоков?
4. Нужна ли «не запоминать меня» (sessionStorage) в MVP?
5. Отдельный Supabase-проект для preview-деплоев или только локальный backend?
