# Веб-кабинет мастера: как это сделано у конкурентов (по страницам)

Дата исследования: 2026-12-02. Источники — официальные справочные центры и страницы продуктов,
жалобы — Capterra, G2, Software Advice, Trustpilot, сообщество Square. Живые аккаунты не
использовались, скриншоты не смотрели. Capterra и Booksy support на прямой запрос отвечают 403,
поэтому отзывы с них взяты из поисковых выдержек; цитаты оттуда помечены как «выдержка».

Обозначения:
- **Факт** — есть в источнике по ссылке; в скобках дата статьи, если она видна.
- **Вывод (inference)** — наша догадка о причинах, источником не подтверждена.
- **не проверено** — не нашли официального подтверждения, поэтому не утверждаем.

Уже собрано в BRD §6/§12 и здесь не повторяется: шаги и ограничения редактирования графика в Altegio
(4 точки входа, шаблоны, сброс отметок), перенос в Fresha только в пределах дня, жалобы на Reservio
«запутанно / сложно поделиться днём».

---

## 1. Вход и первый экран после входа

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Отдельный «Main Dashboard» в *Analytical Reports*: продажи, посещаемость, загрузка, фильтр по периоду и сотруднику; считаются только визиты «Arrived» ([KB, обновл. 2026-10-14](https://alteg.io/en/support/wp-json/wp/v2/docs/1358)). Какой экран открывается сразу после входа — **не проверено** | Дашборд — отчёт для владельца салона, не экран дня мастера | Не найдено |
| Fresha | Статьи про «Home» в справке не нашли. Есть Performance dashboard и Online presence dashboard в отчётах ([глоссарий](https://www.fresha.com/help-center/knowledge-base/reports/270-reports-and-insights-glossary)). Стартовый экран — **не проверено** | Онлайн-дашборд продаёт маркетплейс Fresha (вывод) | Не найдено |
| Booksy Biz (web) | Веб доступен в тарифе Pro, там больше функций, чем в мобильном (Shifts, Inventory) ([FAQ Booksy](https://biz.booksy.com/blog/the-new-booksy-frequently-asked-questions)). Стартовый экран — **не проверено** | Веб/планшет — для салона на ресепшене (вывод) | Не найдено |
| Reservio | Стартовый экран — **не проверено**. Новые запросы на подтверждение показываются уведомлением над календарём ([help, 2026-10-07](https://help.reservio.com/en/articles/5113816-how-to-manually-confirm-and-reject-bookings)) | — | Не найдено |
| Noona HQ | **не проверено** | — | — |
| Square Appointments | Страница *Overview*: pending-запросы, ближайшие записи и сообщения клиентов «at a glance» ([Square help 8444](https://squareup.com/help/us/en/article/8444-accept-or-decline-appointments)) | Входящие и ближайшее в одном месте — модель «inbox» | Не найдено |
| Setmore | В веб-приложении календарь открывается в виде по умолчанию (день/неделя/месяц, настраивается) ([Setmore support](https://support.setmore.com/en/articles/490984-default-calendar-view)) | Для соло-мастера календарь и есть главный экран (вывод) | Не найдено |

**Вывод для Chvilio**
- Взять у Square идею *Overview* как «входящих»: запросы на подтверждение + ближайшие визиты на одном экране; у нас это экран «Сегодня».
- Не делать стартовым экраном аналитику, как Main Dashboard у Altegio: мастеру с 1–8 визитами в день отчёт по загрузке команды не нужен.
- Запросы на подтверждение должны быть видны на первом экране без перехода в отчёты (у Altegio подтверждение лежит в *Analytical Reports > Visits*, см. §5).

---

## 2. Календарь: день / неделя / месяц, перенос, создание из сетки

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Перенос: окно визита (сотрудник, дата, время → Save) или drag по колонке сотрудника, времени или дню; **смена дня drag-ом только в недельном виде** ([KB, обновл. 2026-05-26](https://alteg.io/en/support/knowledge-base/4856860597405/)). Настройки календаря: вид по умолчанию «Team schedule / Resource schedule», первая строка карточки (услуга / клиент / телефон), технические перерывы 0–60 мин ([KB, 2026-11-18](https://alteg.io/en/support/knowledge-base/4850852124317/)). Индикатор загрузки кружками: серый, зелёный <50%, жёлтый 50–80%, красный >80% (там же). В мобильном есть недельный режим ([KB](https://alteg.io/pt-br/support/knowledge-base/4916348091165/)). Месячный вид в вебе — **не проверено** | Основной вид — колонки сотрудников за день: модель салона | Жена владельца: трудно планировать месяц (наше наблюдение, не публичный источник). Публичных жалоб не нашли (BRD §12) |
| Fresha | Семь видов: Day (по сотрудникам/ресурсам), 3 day, Week, Month («bigger picture… across the month»), Timeline, Agenda, Column ([help](https://www.fresha.com/help-center/knowledge-base/calendar/102254-how-you-see-your-calendar), дата не указана). Создание: клик по слоту в Day view → «Add appointment» → клиент слева, услуги справа → Save; время берётся из слота ([help](https://www.fresha.com/help-center/knowledge-base/calendar/260-create-appointments-1), новый дизайн с 2026-12-01). Двойное бронирование разрешено (там же). Пресеты фильтров ([help](https://www.fresha.com/help-center/knowledge-base/calendar/16-manage-your-calendar-display-settings-)) | Много видов, чтобы покрыть салоны разного размера (вывод) | Capterra (выдержка): хотелось видеть несколько дней и сотрудников одновременно; при многих визитах приходится скроллить ([Capterra](https://www.capterra.com/p/142138/Shedul-com/reviews/?page=6)) |
| Booksy Biz | Маркетинг: «Drag-and-drop appointment blocks to instantly reschedule», можно выбрать вид календаря ([biz.booksy.com](https://biz.booksy.com/en-us/features/calendar-scheduling)). Конкретные виды (месяц?) — **не проверено** (support.booksy.com отдаёт 403) | — | Capterra (выдержка): «sometimes is slow or has glitches» ([Capterra](https://www.capterra.com/p/142741/Booksy/reviews/)) |
| Reservio | Создание: клик по дате → короткая форма (обязательно только имя; услуга, сотрудник, время, длительность из услуги, статус, заметка, повтор) → Book; альтернатива — «Create new» ([help, 2026-02-04](https://help.reservio.com/en/articles/5113656-how-to-create-bookings-for-individual-appointments)). Перенос индивидуальной записи — открыть и поменять дату/время; **drag описан только для групповых событий** ([help](https://help.reservio.com/en/articles/5113658-how-to-update-an-appointment-or-an-event)) | Продукт вырос из групповых занятий (вывод) | G2: сложно поделиться днём с коллегами ([G2](https://www.g2.com/products/reservio/reviews)) |
| Noona HQ | Drag для переноса; правый клик → *Move* (рекомендован для переноса на другие недели); растягивание нижнего края меняет длительность; правый клик → *Copy* для повторной записи; отметка «пришёл / не пришёл» из меню ([help, 2026-10-23](https://help.noona.app/en/articles/7044759-calendar-shortcuts)). Создание выделением диапазона в статье не описано | Copy/Move через контекстное меню — замена drag-а между далёкими датами | Не найдено |
| Square Appointments | Веб: Day, Week, 5-Day, Month ([Square help 8442](https://squareup.com/help/us/en/article/8442-set-up-calendar-view-filters-for-appointments)). Создание: слот или *Create* → тип события → клиент → услуги → дата/время, сбоку открытые слоты, предупреждение о двойной записи → Save ([help 5349](https://squareup.com/help/ca/en/article/5349-schedule-and-accept-appointments)). Drag для переноса — только в мобильных приложениях 6.31+ (пост 2024-01-10), для веба **не подтверждено** ([community](https://community.squareup.com/t5/Product-Updates/Drag-amp-drop-to-reschedule-appointments-available-on-Square/ba-p/702876)) | Square — прежде всего POS, календарь вторичен (вывод) | Отзыв: «web calendar interface is horrible», если не на iPad; разный набор инструментов в app и вебе ([Software Advice](https://www.softwareadvice.com/salon/square-appointments-profile/reviews/), выдержка, дата не указана) |
| Setmore | Веб: Agenda, Day (несколько сотрудников), Week и Month (по **одному** сотруднику), Team (до 10 рядом) ([support](https://support.setmore.com/en/articles/490984-default-calendar-view)). Drag для переноса — **не проверено** | Соло-ориентированный продукт: неделя/месяц на одного человека | Capterra: сбои синхронизации с Google, нужно переподключать ([G2](https://www.g2.com/products/setmore/reviews)) |

**Вывод для Chvilio**
- Обязательно: drag в недельном виде между днями (Altegio и Booksy умеют, у Fresha только в пределах дня). Для далёких дат — «Перенести…» и «Скопировать на…» из контекстного меню, как у Noona.
- Месяц нужен не только для обзора визитов (Fresha, Square), а для планирования рабочих дней (см. §3). Setmore показывает в месяце одного сотрудника, и для соло-мастера этого достаточно.
- Создание из сетки — как у Fresha: время берётся из клика, форма в боковой панели. Сразу показывать конфликт, как Square, а не молча разрешать двойную запись.
- Растягивание края визита меняет длительность (Fresha, Noona). Дешёвое действие, которое ожидают.

---

## 3. Рабочий график и исключения

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | См. BRD §12: шаблоны и смены, 4 точки входа, около 10 шагов. Горизонт планирования графика — от 1 до 5 лет ([KB](https://alteg.io/en/support/knowledge-base/4850852124317/)) | Смены для салонов с персоналом | BRD §12; жалобы жены |
| Fresha | *Team > Scheduled shifts* → «Set repeating shifts»: повтор каждые 1–4 недели, начало и конец или *Never*, отметить дни и часы. Перерыв = вторая смена в тот же день. Один день — «Edit this day». До 10 смен в день ([help](https://www.fresha.com/help-center/knowledge-base/calendar/252-schedule-and-update-team-shifts)). Отпуск — *Time off* с галочкой Repeat и датой окончания ([help](https://www.fresha.com/help-center/knowledge-base/calendar/21-manage-time-off-for-your-team-1)). Закрытие бизнеса — *Settings > Scheduling > Closed periods*: диапазон дат, онлайн-запись закрыта, **существующие визиты остаются** ([help](https://www.fresha.com/help-center/knowledge-base/calendar/20-set-business-closed-periods)). Часы работы бизнеса и смены — разные сущности | Три слоя (часы бизнеса, смены, отпуск) под команду | Массового редактирования нескольких дней в статье нет. Capterra (выдержка): блокировку времени обходили через смены (BRD §12) |
| Booksy Biz | Web/tablet: *Staff Management & Resources → Shifts*, там рабочие часы, отпуск и часы бизнеса; повторяющиеся смены, перерывы, разовые изменения. Shifts — только тариф Pro; «Opening Calendar» для Pro нельзя менять с телефона ([FAQ](https://biz.booksy.com/blog/the-new-booksy-frequently-asked-questions)) | Upsell в Pro через веб-функции (вывод) | Изменить график с телефона нельзя — только веб/планшет (факт из FAQ) |
| Reservio | Исключение на день: *Calendar → Staff → Manage schedule* → выбрать неделю → у каждого дня поменять часы, закрыть крестиком или добавить второй блок → Finish ([help, 2026-02-04](https://help.reservio.com/en/articles/5113706-managing-the-schedule-for-particular-days)). Выбор нескольких дней сразу в статье не описан. Отпуск: *Settings > Business > Vacations*, From–To, весь день или часы, выбор сотрудников ([help, 2026-02-04](https://help.reservio.com/en/articles/5113714-set-up-holidays)) | Недельная сетка с правкой по дню — близко к нашей модели | Дни правятся по одному; отпуск живёт в настройках, а не в календаре |
| Noona HQ | Часы бизнеса — в *Settings*; часы сотрудника — в *Schedule*: по дням, разделённые смены, копирование другим сотрудникам. **Все исключения (отпуск, перерыв, выходной) — blocked time**: выделить диапазон в календаре → «Add calendar unavailability» → повтор, All-day, сотрудники ([help](https://help.noona.app/en/articles/14209701-manage-your-working-hours)) | Одна сущность для исключений — проще модели | Отпуск рекомендуют делать ежедневно повторяющимся блоком до возвращения ([help](https://help.noona.app/en/articles/7020229-set-your-work-schedule)), то есть отдельного «отпуска» нет |
| Square Appointments | Иконка часов в календаре → «Recurring schedule» или «One-time change» (выбор недели и сотрудника, правка дней). Отпуск на несколько дней делается через one-time change. Массовой правки нет ([help 8443](https://squareup.com/help/ca/en/article/8443-manage-staff-schedules-and-availability-with-square-appointments)) | — | Исключение привязано к неделе, на месяц нужно менять 4–5 раз (вывод из описания) |
| Setmore | *Settings* → профиль сотрудника → вкладки Working hours, Breaks, Time off (даты начала и конца, повтор) ([support](https://support.setmore.com/en/articles/7003662-staff-working-hours-breaks-and-time-off)) | Классическая модель | Отзывы старых лет: одинаковая доступность для всех типов услуг ([Capterra](https://www.capterra.com/p/122035/SetMore/reviews/)) |

**Вывод для Chvilio**
- Ни у кого не нашли выделения нескольких дат с одним действием на всё выделение. Это наше главное отличие (A2), его стоит защищать.
- Взять у Noona «одну сущность для исключения», но с явным типом «закрыт / изменённые часы». Отпуск — это диапазон закрытых дней, а не повторяющийся блок.
- Взять у Fresha правило closed period: существующие визиты не удаляются, но их нужно показать списком «требуют переноса».
- Не уводить график в Настройки (Reservio, Setmore) и не делать его функцией платного тарифа или только для веба (Booksy).

---

## 4. Создание, перенос и отмена записи

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Статусы Pending / Arrived / No-show / Confirmed меняются наведением на угол карточки без открытия визита; онлайн-записи с фиолетовой шапкой, созданные персоналом — с зелёной ([KB, 2026-11-18](https://alteg.io/en/support/knowledge-base/4856840660637/)). Перенос — см. §2. Число шагов создания — **не проверено** | Статусы управляют зарплатой и статистикой салона | Не найдено |
| Fresha | Из сетки: слот → клиент → услуги → Save (около 4 действий). Через *Add > Appointment*: услуги → Continue → свободные слоты, «Next available date», «Check all professionals», «Join the waitlist» ([help](https://www.fresha.com/help-center/knowledge-base/calendar/260-create-appointments-1)). Повторяющиеся записи — отдельная статья ([список](https://www.fresha.com/help-center/knowledge-base/calendar)) | Два пути: «знаю время» и «ищу время» | Software Advice: управление отменами ограничено ([SA](https://www.softwareadvice.com/salon/shedul-profile/reviews/), выдержка) |
| Reservio | Форма: имя (обязательно), email, телефон, услуга, сотрудник, дата и время, длительность, статус, заметка, повтор ([help](https://help.reservio.com/en/articles/5113656-how-to-create-bookings-for-individual-appointments)). Отмена — Delete с необязательным сообщением клиенту ([help](https://help.reservio.com/en/articles/5113658-how-to-update-an-appointment-or-an-event)) | — | Отмена называется «Delete», визит пропадает из истории — **не проверено**, что именно происходит |
| Noona HQ | Copy для повторной записи, Move, длительность растягиванием ([help](https://help.noona.app/en/articles/7044759-calendar-shortcuts)) | — | Не найдено |
| Square | Около 7 шагов, сбоку открытые слоты, предупреждение о двойной записи ([help 5349](https://squareup.com/help/ca/en/article/5349-schedule-and-accept-appointments)) | — | См. §2 |
| Booksy, Setmore | Число шагов — **не проверено** | — | — |

**Вывод для Chvilio**
- Два входа, как у Fresha: клик по клетке (время известно) и кнопка `N` с подбором ближайших свободных слотов.
- «Записать снова» (Copy у Noona) — одно действие из визита и из профиля клиента. Для мастера с постоянными клиентами это частый сценарий.
- Статус меняется с карточки без открытия (Altegio). Цвет источника (онлайн или вручную) — хорошая подсказка.
- Отмена — это не удаление: визит остаётся в истории клиента, а в тосте есть «Вернуть».

---

## 5. Онлайн-запросы на запись (ожидают подтверждения)

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Ручное подтверждение: «Confirm appointment» в *Analytical Reports > Visits* или в окне визита ([KB](https://alteg.io/en/support/knowledge-base/4871246346909/), выдержка из поиска). Отдельно — запрос, в котором **клиент** сам подтверждает визит; если не подтвердит, статус не меняется ([KB](https://alteg.io/en/support/knowledge-base/12216010315549/)) | Подтверждение задумано как исключение, а не основной поток | Очередь входящих спрятана в отчётах (факт пути), отдельной очереди не нашли |
| Fresha | Ручного подтверждения онлайн-записей в настройках **не нашли**; настройки — lead time от «Immediately» до 2 недель, горизонт до 12 месяцев ([help](https://www.fresha.com/help-center/knowledge-base/calendar/257-manage-online-bookings-settings)). Защита записи предоплатой или картой ([help](https://www.fresha.com/help-center/knowledge-base/calendar/260-create-appointments-1)) | Маркетплейс выигрывает от мгновенного подтверждения (вывод) | — |
| Booksy Biz | «Require manual appointment confirmation» для отдельных услуг ([biz.booksy.com](https://biz.booksy.com/en-us/features/calendar-scheduling)). Где появляются запросы — **не проверено** | — | — |
| Reservio | Переключатель в правилах записи. Запрос — **штрихованный блок** в календаре и уведомление над календарём; в окне можно сменить мастера, написать клиенту сообщение, нажать Confirm или Reject. В мобильном — счётчик на иконке уведомлений ([help, 2026-10-07](https://help.reservio.com/en/articles/5113816-how-to-manually-confirm-and-reject-bookings)) | Хорошо продуманный поток | Не найдено |
| Noona HQ | Ручного подтверждения не нашли; есть «booking offers», которые подтверждают вручную ([help](https://help.noona.app/en/articles/12899500-booking-offers)) | — | — |
| Square | Включается в *Settings > Calendar & Booking*. Запросы — на *Overview* в Notifications и в календаре; Accept или Decline, клиент получает уведомление; клиент может отменить, пока запрос ждёт. В UK/IE сначала нужно включить reservation guarantee ([help 8444](https://squareup.com/help/us/en/article/8444-accept-or-decline-appointments)) | — | Не найдено |
| Setmore | **не проверено** | — | — |

**Вывод для Chvilio**
- Копировать Reservio и Square: запрос виден в двух местах сразу — штрихованный блок в сетке и очередь «Ожидают» на экране «Сегодня» со счётчиком в навигации.
- Подтвердить и отклонить — одним кликом прямо из очереди, без открытия окна. Сообщение клиенту необязательно (Reservio).
- Не прятать подтверждение в отчётах, как Altegio.
- В сетке показывать, с какими визитами или паузами конфликтует запрос, до того как мастер его подтвердит.

---

## 6. Клиенты: список, профиль, история, заметки, поиск

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Карточка: около 15 полей (категория, приоритет, скидка, номер карты, «запрет онлайн-записи», баланс и т.д.) и вкладки Visit history (фильтры «неоплаченные / долг»), Statistics, Messages & calls, Loyalty, Client accounts, Notifications, Files ≤12 МБ, WhatsApp ([KB, 2026-10-14](https://alteg.io/en/support/knowledge-base/4861029589661/)). Поиск клиента из календаря показывает историю, но **без товаров, скидок и комментариев к визиту** ([KB](https://alteg.io/en/support/knowledge-base/11656104688797/)) | CRM и лояльность для салонов и сетей | Карточка перегружена для мастера (вывод); неполная история в поиске (факт) |
| Fresha | *Clients > Clients list*; профиль с визитами, продажами и товарами. Заметки во вкладке Notes, новые сверху, с датой и автором, сгруппированы по месяцам; удалённую заметку не восстановить ([help](https://www.fresha.com/help-center/knowledge-base/clients/101248-add-notes-to-client-profiles)). Отдельные «staff alerts» видны в карточке визита ([help](https://www.fresha.com/help-center/knowledge-base/clients/54-add-staff-alerts-to-client-profiles)) | Алерт — для смены персонала | Разные статьи называют раздел по-разному (Records / Documents and Notes) — следы переделок интерфейса |
| Reservio | Бронирования доступны из *Clients > Bookings* ([help](https://help.reservio.com/en/articles/5113658-how-to-update-an-appointment-or-an-event)). Подробности профиля — **не проверено** | — | — |
| Booksy, Noona, Square, Setmore | **не проверено** (Square: данные клиента при записи сохраняются в customer directory ([help 5349](https://squareup.com/help/ca/en/article/5349-schedule-and-accept-appointments))) | — | — |

**Вывод для Chvilio**
- Профиль — одна колонка: контакты, одна важная заметка (как staff alert у Fresha: видна в визите), история визитов с комментариями, кнопка «Записать снова». Без вкладок лояльности и файлов.
- Поиск `/` из любого места, по имени и телефону; в результате сразу последний визит и заметка. Не повторять пробел Altegio: в поиске должна быть полная история.
- Заметки к визиту и к клиенту разделить, но показывать вместе в истории.

---

## 7. Финансы и отчёты

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Main Dashboard: выручка (услуги и товары), средний чек, уникальные, новые, вернувшиеся и потерянные клиенты, загрузка; учитываются только визиты «Arrived»; предоплаты и абонементы не входят ([KB](https://alteg.io/en/support/wp-json/wp/v2/docs/1358)) | Отчёт для владельца салона | Если забыть отметить «Arrived», выручка неверна (вывод из правила расчёта) |
| Fresha | Отчёты бесплатны; Sales summary, Finance summary, Performance dashboard, экспорт PDF/CSV/XLSX; часть отчётов в платном add-on Insights; данные обновляются каждые 30–80 минут ([overview](https://www.fresha.com/help-center/knowledge-base/reports/614-reporting-and-analytics-overview), [глоссарий](https://www.fresha.com/help-center/knowledge-base/reports/270-reports-and-insights-glossary)) | Upsell Insights (вывод) | Задержка данных 30–80 минут (факт) |
| Reservio | *Settings → Reporting → Statistics*, **только в браузере**: число записей, отмены и no-show, загрузка, новые и повторные клиенты, источник записи; выручка — только как «будущий доход» по сотрудникам и услугам, отдельного отчёта по выручке нет; CSV; тарифы Starter+ ([help](https://help.reservio.com/en/articles/5113829-how-to-check-and-export-statistics)) | Reservio — инструмент записи, не касса | Нет «сколько я заработал» (факт) |
| Square | Есть, но сильнее как POS-отчёты; для Appointments — **не проверено** подробно | — | Отзывы: высокие комиссии за обработку платежей ([Capterra](https://www.capterra.com/p/170263/Square-Appointments/reviews/)) |
| Setmore | Отзывы: «reporting features are limited» ([Capterra](https://www.capterra.com/p/122035/SetMore/reviews/), старые отзывы) | — | см. факт |
| Booksy | Отзывы: медленные и запутанные выплаты, непоследовательные комиссии ([Software Advice](https://www.softwareadvice.com/scheduling/booksy-profile/)) | Платёжный бизнес Booksy (вывод) | см. факт |
| Noona | **не проверено** | — | — |

**Вывод для Chvilio**
- Мастеру нужны три числа за месяц: «ожидается», «оплачено», «не оплачено (прошедшие визиты)», и список неоплаченных. Reservio не умеет и такого, Altegio прячет это в салонной аналитике.
- Считать по нашим статусам и явно показывать визиты без отметки об оплате, а не терять их молча, как Altegio с «Arrived».
- Данные сразу после действия, без задержки (у Fresha 30–80 минут). Экспорт CSV — дешёвая «страховка» для бухгалтера.

---

## 8. Услуги и ссылка онлайн-записи

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Сначала категории, потом услуги; импорт из Excel; отдельное «имя для онлайн-записи» у категории и услуги; переключатель «онлайн-запись» на услугу ([KB](https://alteg.io/en/support/knowledge-base/4838077232925-adding-categories-and-services/)). Ссылки: *Online booking > Online booking links* — общая, на категорию или на специалиста ([KB](https://alteg.io/en/support/knowledge-base/categories/online-booking-settings/)). Настройки записи: шаг слота, «Time before visit», окно часов записи, тип слотов Optimal/Flexible, срок отмены клиентом до 48 ч шагом 15 мин ([KB, 2026-11-18](https://alteg.io/en/support/knowledge-base/4903499358237-setting-online-booking)) | Много вариантов для сетей | Настройки разнесены по группам «Increase conversions / Functionality / More features» — шаг слота спрятан в «More features» (факт структуры) |
| Fresha | Каналы: маркетплейс Fresha, Facebook и Instagram, Reserve with Google, прямые ссылки; клиенту нужен аккаунт Fresha ([help](https://www.fresha.com/help-center/knowledge-base/online-presence/101646-learn-how-clients-book-appointments-online)). Lead time и горизонт — в *Settings > Scheduling > Availability* ([help](https://www.fresha.com/help-center/knowledge-base/calendar/257-manage-online-bookings-settings)) | Обязательный аккаунт строит маркетплейс (вывод) | Клиенту нужен аккаунт Fresha (факт) |
| Reservio | Услуги: категории, изображения, буфер, несколько цен, «сделать недоступной», вопросы в форме записи; отдельные часы записи на услугу; лимит записей в день ([коллекция](https://help.reservio.com/en/collections/3921993-calendar-booking-management)) | — | Не найдено |
| Square | Отдельная статья о клиентских инструментах записи ([help 5353](https://squareup.com/help/article/5353)), детали — **не проверено** | — | — |
| Booksy, Noona, Setmore | **не проверено** | — | — |

**Вывод для Chvilio**
- Одна ссылка мастера с одной страницей настроек: шаг, min notice, горизонт, срок отмены, «подтверждать вручную». Не прятать шаг слота в «More features», как Altegio.
- Переключатель «показывать онлайн» прямо в строке услуги (Altegio); редактировать услугу в строке списка, без полностраничной формы.
- Клиенту аккаунт не нужен — это прямое отличие от Fresha.

---

## 9. Настройки, аккаунт, клавиатурные сокращения

| Конкурент | Что сделано (факт) | Почему так, вероятно (вывод) | Где неудобно |
| --- | --- | --- | --- |
| Altegio | Режим «Administration», настройки календаря в *Settings > Digital schedule*, уведомления в *Notifications > Notification types* с 7-шаговым включением ([KB](https://alteg.io/en/support/knowledge-base/4871003653149/)). Клавиатурные сокращения — **не найдено** | Большая настраиваемость для сетей | Глубина меню (факт путей) |
| Fresha | Настройки календаря в шестерёнке; клавиатурных сокращений в справке **не найдено** | — | — |
| Setmore | **Есть**: `D` день, `W` неделя, `M` месяц, `T` команда ([support](https://support.setmore.com/en/articles/490984-default-calendar-view)) | — | — |
| Noona HQ | Клавиатуры не нашли; есть контекстное меню по правому клику (Move, Copy, статус) ([help](https://help.noona.app/en/articles/7044759-calendar-shortcuts)) | — | — |
| Booksy | Выход — иконка с инициалами внизу слева ([FAQ](https://biz.booksy.com/blog/the-new-booksy-frequently-asked-questions)); клавиатура — **не проверено** | — | — |
| Reservio, Square | Клавиатура — **не найдено** | — | — |

**Вывод для Chvilio**
- Клавиатура почти нигде не документирована; Setmore — единственный пример (`D/W/M`). Наш набор A7 (`N`, `T`, `←/→`, `D/W/M`, `/`, `Esc`) уже шире рынка. Подсказка `?` со списком сокращений стоит дёшево.
- Правый клик по визиту с Move/Copy/статусом (Noona) — тот же уровень скорости для тех, кто не пользуется клавиатурой.
- Настройки — одна страница «Профиль» с разделами; без режима «Administration» и путей в 3–4 уровня, как у Altegio.

---

## Что не удалось проверить

- Стартовый экран после входа: Altegio, Fresha, Booksy, Reservio, Noona.
- Booksy Biz web — справка (support.booksy.com) отвечает 403; все факты из маркетинговых страниц и FAQ.
- Setmore: drag для переноса, подтверждение запросов, профиль клиента, отчёты.
- Noona: профиль клиента, отчёты, ссылка записи, ручное подтверждение.
- Square: drag в веб-дашборде (подтверждён только в мобильных приложениях), отчёты Appointments.
- Altegio: число шагов создания записи, месячный вид в вебе.
- Отзывы Capterra прочитаны только через выдержки поиска, напрямую сайт отдаёт 403; даты отдельных отзывов в основном не видны.
