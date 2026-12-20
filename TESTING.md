# Test checklist

## Automated

```bash
npm run test:sql
```

This runs all three migrations in an in-memory Postgres set up with Supabase's roles and default grants.
It then checks 45 rules:

- anon cannot write to any table or read the audit log or passcode hashes
- wrong passcodes are rejected, with a 1.5 s delay, and lockout follows after repeated failures
- one vertical cannot create, edit, delete or move another vertical's events, or use its sub-clubs
- admin can edit every vertical
- only admin can manage blackouts, sub-clubs, passcodes and history
- every write is audited
- all seed rows load

## Manual: against the deployed site

Set these in a shell first:

```bash
URL=https://<ref>.supabase.co
KEY=<anon key>
```

### 1. Wrong passcode rejected
- [ ] Click **Club login** and enter a wrong passcode. After about 1.5 s it shows **"Wrong passcode."** and
      editing stays locked.
- [ ] Make 8 more wrong attempts in a row. You get **"Too many wrong passcodes. Try again in 15 minutes."**
      The correct passcode is also refused from that network for 15 minutes.
- [ ] Enter the correct passcode. The badge shows **Editing as &lt;vertical&gt;**.

### 2. Vertical A cannot edit or delete vertical B's events
- [ ] Unlocked as Technical, open a Cultural event. It has **no Edit or Delete** buttons.
- [ ] Unlocked as Technical, the add form shows the vertical locked to *Technical*, and the sub-club list
      contains only Technical clubs.
- [ ] Server side, try to delete a Cultural event with the Technical passcode. Copy the event id from the
      Supabase table editor.
      ```bash
      curl -s -X POST "$URL/rest/v1/rpc/delete_event" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
        -H 'Content-Type: application/json' -d '{"p_passcode":"<technical passcode>","p_id":"<cultural event id>"}'
      # → {"ok": false, "error": "You can only delete events of your own vertical."}
      ```
- [ ] Unlocked as **admin**, any event shows Edit and Delete.

### 3. Anon cannot write directly through the API
```bash
# insert → 401/403, "permission denied for table events" (code 42501)
curl -s -X POST "$URL/rest/v1/events" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  -H 'Content-Type: application/json' \
  -d '{"title":"hack","vertical_id":"technical","start_date":"2027-01-05","end_date":"2027-01-05","updated_by_vertical":"x"}'

# update / delete → permission denied
curl -s -X PATCH "$URL/rest/v1/events?title=eq.VJMUN" -H "apikey: $KEY" -H "Authorization: Bearer $KEY" \
  -H 'Content-Type: application/json' -d '{"title":"hacked"}'
curl -s -X DELETE "$URL/rest/v1/events?title=eq.VJMUN" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"

# audit log and private schema are not readable
curl -s "$URL/rest/v1/audit_log?select=*" -H "apikey: $KEY" -H "Authorization: Bearer $KEY"   # permission denied
```
- [ ] All four are refused, and the calendar is unchanged.

### 4. Multi-day spans render across month boundaries
- [ ] Unlocked, drag from **Mon 29 Mar** to **Fri 2 Apr**, or click 29 Mar and then shift-click 2 Apr,
      and save. In **March**, the bar runs to 2 Apr in the trailing April days. In **April**, it starts
      at 1 Apr with a squared left edge, meaning it continues from earlier.
- [ ] The seeded **MST** grey band covers 26–28 Feb in the February view and 1–5 Mar in the March view.
- [ ] A span crossing a week boundary (e.g. *Tech competitions*, 10–16 Jan) shows on both week rows,
      with a "›" marker where it continues.
- [ ] In Week view for 29 Mar – 4 Apr, the event shows as one bar.

### 5. Add and delete update live on a second device
- [ ] Open the site on a phone (or a second browser) and a laptop. The header shows **● Live**.
- [ ] On the laptop, unlock and add an event. It appears on the phone within a second or two without a
      reload.
- [ ] On the laptop, delete it. Confirm the dialog ("Delete &lt;title&gt; on &lt;dates&gt;?"). It
      disappears from the phone.
- [ ] Unlock as admin and open **Admin → History**. Both the create and the delete are listed, with
      before/after details.

### Also worth a quick look
- [ ] Phone: tap a date to open the day sheet. When unlocked, it has an **Add event on this day** button.
- [ ] A day with more than 3 events shows "+N more", which opens the day's full list.
- [ ] Viewer mode: clicking an empty date does nothing, and clicking an event opens the read-only drawer.
- [ ] Export: Print shows every event on the page. The downloaded .ics imports into Google Calendar.
      `https://<user>.github.io/<repo>/calendar.ics` loads.
- [ ] Filter chips, sub-club filter and search all narrow the calendar. Dark mode toggle works.
