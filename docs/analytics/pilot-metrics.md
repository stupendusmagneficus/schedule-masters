# Weekly pilot metrics

`pilot-metrics.sql` is a single read-only query that answers the pilot's weekly
questions from the production database, with no paid analytics tool. It returns
aggregates only: no names, emails, phones, notes or IDs.

## How to run

1. Open the Supabase dashboard, SQL editor, and paste the contents of
   `docs/analytics/pilot-metrics.sql`.
2. By default the window is the last 7 days. To report another week, edit the
   two timestamps in the `params` CTE, for example
   `timestamptz '2026-12-07 00:00+01'` and `timestamptz '2026-12-14 00:00+01'`.
3. Run it. The result has one row per figure: `metric`, `dimension`, `value`,
   `unit`. Copy the rows into the weekly review.

The query only reads (`select`), so it is safe to re-run. The SQL editor runs
as a privileged role, which is why it can see all workspaces; never expose this
query through the app or the public API.

## Metrics and targets

| Metric | How it is computed | Target |
| --- | --- | --- |
| `appointments_created` | Appointments created in the window, grouped by `source` (`public_booking`, `master_created`, `imported`). | Trend only |
| `public_booking_share` | Public-booking share of appointments created in the window. | At least 20% after the first month |
| `past_visits` / `closure_rate` | Appointments whose end time falls in the window and is already past. Closed = `completed`, `no_show`, `cancelled_by_customer`, `cancelled_by_master`. Still open = `pending` or `confirmed`. Rate = closed / all. | At least 95% |
| `median_response_minutes` | For public requests created in the window, minutes from creation to the first `pending` -> `confirmed` / `cancelled_by_master` event in `appointment_events`. Undecided requests are not counted (see `public_requests_decided`). | At most 120 minutes |
| `active_days_per_master` | Per workspace, distinct local calendar days in the window with a master action: a manually created booking, an appointment update, or a status event with an acting user. Reported as average and median, plus `active_masters`. | Trend only; aim for the days the master works |
| `new_workspaces`, `activation_rate` | Workspaces created in the window, and the share that got their first appointment on the same local calendar day. | At least 60% |

### Not directly measurable

- **Wife enters at least 90% of real visits.** The database only knows what was
  entered. Compare the `master_created` count plus `public_booking` count for
  the week with the paper diary or phone calendar kept in parallel. Manual
  check, target 90% or more.

### Caveats

- `active_days_per_master` is approximate: `appointments.updated_at` also moves
  on system updates (for example email state changes), so a day can count as
  active without the master opening the app. Treat it as an upper bound.
- Activation uses the workspace's own time zone for "same day".
- The median ignores requests that nobody has decided yet, so a growing
  backlog can hide behind a good median. Check the closure rate and pending
  count next to it.
- Appointments are never deleted by the app, but data retention may remove old
  rows; run the query on recent weeks.

## Sample output

Local database with synthetic data (10 appointments, 3 public, 3 workspaces):

```
 metric                    | dimension                  | value | unit
---------------------------+----------------------------+-------+---------
 appointments_created      | master_created             |     7 | count
 appointments_created      | public_booking             |     3 | count
 appointments_created      | total                      |    10 | count
 public_booking_share      | all                        |  30.0 | percent
 past_visits               | closed                     |     6 | count
 past_visits               | still_pending_or_confirmed |     4 | count
 closure_rate              | all                        |  60.0 | percent
 public_requests_decided   | all                        |     3 | count
 median_response_minutes   | all                        | 120.0 | minutes
 active_masters            | all                        |     1 | count
 active_days_per_master    | avg                        |   7.0 | days
 active_days_per_master    | median                     |   7.0 | days
 new_workspaces            | all                        |     3 | count
 new_workspaces            | first_appointment_same_day |     1 | count
 activation_rate           | all                        |  33.3 | percent
```

Related: [Pilot dashboard](pilot-dashboard.md) covers the PostHog panels.
