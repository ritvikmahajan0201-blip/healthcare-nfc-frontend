# UI Redesign Prompts for Claude Code

Paste these into `claude` (run from the `healthcare-nfc-frontend` folder) **one at a time, in order**. Wait for each to finish and check it in the browser (`npm run dev`) before sending the next one.

Tip: also drag the two reference images into the terminal (or give their file path) along with Prompts 2 and 3. Claude Code can see images, so it will match them much more closely.

---

## Prompt 0: Ground rules (send first)

```
I'm redesigning the Doctor and Patient dashboards in this React 18 + Vite + TypeScript + Tailwind 3 app. Before writing code, read:
- src/App.tsx (routes), src/components/layout/Layout.tsx and Header.tsx
- src/pages/doctor/Dashboard.tsx and src/pages/patient/Dashboard.tsx
- src/components/ui/* (Card, Button, Avatar, Tabs, Progress, Badge)
- src/components/medical/BodyPartPicker.tsx and src/hooks/useBodyParts.ts
- src/stores/* and src/types/index.ts, tailwind.config.js, src/index.css

Then give me a short summary of the existing layout, the data each dashboard uses, and the routes. Rules for everything that follows:
- Keep all existing logic, stores, API calls, auth/role guards, NFC, and routes working. This is a visual redesign only.
- Use only libraries that are already installed (Tailwind, lucide-react, framer-motion, clsx/tailwind-merge). Don't add a chart library: build charts with plain SVG/divs.
- Make the layouts responsive: sidebar collapses to a drawer below lg, cards stack on mobile.
- Keep TypeScript strict and make `npm run build` and `npm run lint` pass after every step.
Don't change any code yet. Just summarize and wait.
```

---

## Prompt 1: Design tokens and role-aware layout shell

```
Step 1: design tokens and layout shell. No dashboard content yet.

1. In tailwind.config.js, add (don't remove the existing colors):
   - `doc` dark theme: bg '#0B1220' (outer page), surface '#0F1829' (sidebar/panels), card '#111C30', cardAlt '#0A1426', border '#1E2A40', accent '#22D3EE' (cyan), accentStrong '#14C8D8', accentGrad from '#2DE1E8' to '#12B5C9', text '#E6EDF7', muted '#8A97AD', warn '#F5A524'.
   - `pat` light theme: bg '#F4F5F9', surface '#FFFFFF', primary '#4F46E5' (indigo/violet), primarySoft '#EEF0FF', orange '#F97362', sky '#38BDF8', text '#1E1B39', muted '#9A9AB0', border '#EEEFF4'.
   - Border radius: 'card' 20px, 'shell' 36px. Soft shadow: 'card' 0 8px 30px rgba(17,24,39,0.06). Glow shadow: 'glow' 0 0 24px rgba(34,211,238,0.55).
   - Font family: 'Poppins' for the doctor theme and 'Urbanist' (fall back to Poppins) for the patient theme. Load both from Google Fonts in index.html.
2. Make Layout.tsx role-aware: doctors get DoctorShell, patients get PatientShell, and admin keeps the current layout. Put both new shells in src/components/layout/.
3. DoctorShell (dark): full-height page on doc.bg. The app sits in a large rounded-shell container. Left sidebar (~230px, doc.surface) has:
   - Logo at the top: a cyan filled circle overlapping the text "Health." in white bold.
   - Nav with lucide icons + labels: Dashboard (LayoutGrid), Health (HeartPulse), Statistics (BarChart3), Notifications (MailCheck), Analytics (PieChart). Map them to the existing doctor routes (Dashboard, Scan, History, AccessRequests, Diagnostic/Emergency). Active item: white text + cyan icon. Inactive: muted.
   - Bottom: a small centered "Powered by / Health. / Healthcare" block and a tiny footer line.
   - Top bar on the right: two 40px rounded-xl icon buttons (bell with an amber icon, settings with a sky icon) on a #2A3446 background, then the doctor's name (bold white) with "Rg. No. <license/id>" underneath (muted), and a 44px rounded-lg avatar. Use the logged-in user from authStore.
4. PatientShell (light): page bg pat.bg. A white rounded-shell container with three columns:
   - Narrow icon rail (~100px, white, right border): logo at the top (a 3-petal clover mark in pat.primary, built in SVG). Vertical icon buttons: Home, Activity, Calendar/Files, Messages/Access requests, Settings, then Logout at the bottom. Active item is a 48px rounded-2xl pat.primary square with a white icon. Inactive icons are light gray. Map them to the patient routes (Dashboard, Files, NFC, AccessRequests, Settings).
   - Main content area on pat.bg (rendered by the page).
   - Optional right panel slot (~340px, white) that the page can fill (used by the dashboard).
Show me the result in the browser before going on.
```

---

## Prompt 2: Doctor dashboard (dark, attach image 1)

```
Step 2: rebuild src/pages/doctor/Dashboard.tsx to match the attached dark "Health." dashboard image as exactly as possible, inside DoctorShell. Break it into components under src/components/doctor/dashboard/. Data shown is for the patient currently selected / last scanned via NFC. If the store has no such patient, use a clearly-marked mock object in src/lib/mockVitals.ts with the same shape so I can wire it up later.

Layout: two columns, a main column (~60%) and a body-model column (~40%).

Row 1, three vital cards (equal width, ~180px tall, rounded-card):
- Temperature: cyan gradient (accentGrad) bg, dark-navy text. Title "Temperature" (semibold), small "1.6%" change under it, big value "36.6°" at the bottom-left (text-3xl light). An SVG ECG/heartbeat line in white on the right half.
- Blood Sugar: dark (doc.cardAlt) card, white text. "Blood Sugar", "2.1%", small "mg/dL" label, big "120/160".
- Blood Pressure: cyan gradient like Temperature. "Blood Pressure", "0.4%", a smooth white SVG wave curve on the right, small "mmHg" label, big "80/120".

Row 2, four small stat tiles (doc.card, centered): "34 / Years Old", "180 / Height, cm", "68 / Weight, kg", "A+ / Blood Type". Large white number, small muted label.

Row 3, Heart Rate card (doc.cardAlt, tall):
- Header: "Heart Rate" bold white on the left, "View All Trends >" on the right.
- Tabs: Day / Week / Month / Year. Active tab is cyan text, others muted. Switching changes the dataset.
- Chart built in SVG/divs: y-axis 20–100 with labels, x-axis times 9:00–14:00, a thin axis line. About 22 vertical rounded "pill" bars (width 6px) with varying heights and offsets, colored on a gradient from teal (#14B8A6) to cyan (#67E8F9). Some columns have a small dot separated from the bar, as in the image. Center label: "92" bold with "avg bpm" muted under it. On bar hover, show a tooltip with time + bpm.

Right column, the body model:
- Reuse/adapt BodyPartPicker if possible. Otherwise render a front-facing human figure (light gray #E5E7EB, soft shading via SVG gradients) standing on two concentric dark ellipses (a floor platform).
- Glowing cyan hotspots (12px dot with white center, shadow-glow, pulsing framer-motion ring) at chest, left elbow and right knee.
- A popup card attached near the chest hotspot: dark navy, cyan 1px border, rounded-lg. "Oxygen level", "1.2%", small "SpO2", big "95%".
- Left/right arrow buttons (cyan chevrons on #1E293B, rounded-lg) at mid-height on either side. They cycle the highlighted hotspot/metric (Oxygen → Heart → Joint...).
- Clicking a hotspot opens the matching scoped reports (use the existing ScopedReportView / useBodyParts if they fit).

Motion: cards fade/slide up in sequence on load (framer-motion stagger). Bars grow from the bottom. Hover lifts cards slightly.
Match spacing, font sizes and colors to the image closely. When done, run build + lint and tell me what's mocked vs. real data.
```

---

## Prompt 3: Patient dashboard (light, attach image 2)

```
Step 3: rebuild src/pages/patient/Dashboard.tsx to match the attached light "Dashboard / My Profile" image as exactly as possible, inside PatientShell. Components go under src/components/patient/dashboard/, mock data in src/lib/mockPatientDashboard.ts (clearly marked), real user data from authStore where available.

Main area (pat.bg, padding ~40px):

Header row: "Dashboard" (text-3xl extra-bold, pat.text) with "Hi <firstName>, Good Morning" under it (muted, time-of-day greeting computed from the clock). On the right: a pill search input (white, rounded-full, ~420px, Search icon, placeholder "Search activities ...") and a 48px white round bell button.

Row 1, three activity cards (white, rounded-card, shadow-card, ~100px tall):
- Walking: indigo walking icon, "Walking" semibold, "3612 steps" muted, and an orange (pat.orange) squiggly SVG sparkline on the right.
- Running: running icon, "Running", "2.6 Km", a mini bar chart of thin vertical bars alternating indigo and orange.
- Cycling: bike icon, "Cycling", "57 Min", an orange circular progress ring (about 75%) with a faded track.

Row 2:
- Activity card (wide, ~60%): title "Activity" + small muted "(In min)". A "Weekly ⌄" dropdown on the right (reuse Dropdown). Legend: sky dot "Walking", orange dot "Running". SVG chart with y-axis 00–80 and x-axis Sun–Sat. Two smooth cubic-bezier curves: sky-blue with a soft vertical gradient fill underneath, and a light orange one without fill. The selected day (Mon) shows a dark pill label on the x-axis, a dashed vertical guide line, a white dot with a blue ring on the curve, and a small white tooltip "50m Walking". Hovering other days moves the marker.
- Card on the right (~40%): reuse this for the app's purpose. Title "Your NFC Card" (instead of "Your Watch"). A large 270° arc gauge (indigo stroke on a light track, rounded caps) with a card/watch icon in the middle. Text "64% Profile complete" (bold number). Below, a pill button in pat.primary: "View Card" linking to the NFC page.

Row 3:
- Map/appointment card (~35%): rounded image area showing a stylized map (light SVG streets/water, no external map API) with "View on Google Map" tag top-left, a dashed indigo route, an orange star pin and avatar pins. To the right: walking icon, "Walking", "15:00 to 17:00 pm", location text, an overlapping avatar stack with "+6", and a full-width indigo "Join" pill button.
- Exercises card (~65%): "Exercises" title. Three progress rows (label left, "4 of 6 (hours)" right in small muted text, rounded thin bar in pat.primary on a light track): Body Building 4/6, Swimming 3/4, Soccer 90/180 min. On the right side, a soft lavender (pat.primarySoft) rounded panel with an illustration (a duffel bag + bottle drawn in SVG, or use a placeholder image in public/).

Right panel (white, in PatientShell's right slot):
- "My Profile" title (text-2xl bold) with a round "..." menu button.
- Large 136px circular avatar (from the user, fallback initials via Avatar), name below (text-2xl semibold), level/role below in muted ("Beginner", or blood group/patient ID for us).
- Mini calendar: "Nov - 2021" (use the current month via date-fns) with < > round buttons. One week row of day names + dates. Today is highlighted as a tall indigo pill with white text. The arrows move the week.
- "Messages" header with "See all" link in indigo. A list of 4 items: 44px avatar, bold name, muted one-line preview (truncate), time on the right. Use doctor access requests / notifications from accessStore where possible. Otherwise use mock.

Motion & polish: staggered fade-in, card hover lift, animated ring/gauge fill on mount, curve draw-in animation. Responsive: below xl the right panel moves under the main content. Below md everything is single-column.
Run build + lint when done and list what's mocked.
```

---

## Prompt 4: Polish & verification pass

```
Final pass on both dashboards:
1. Compare each page side by side with its reference image and fix differences in spacing, font sizes, colors, border radii, and alignment. List what you changed.
2. Check 375px, 768px, 1280px and 1600px widths. No horizontal scroll, nothing overlapping.
3. Accessibility: aria-labels on icon-only buttons, visible focus rings (cyan in the doctor theme, indigo in the patient theme), sufficient contrast on muted text, keyboard-usable tabs/arrows/hotspots, prefers-reduced-motion disables the animations.
4. Remove any unused old dashboard components/CSS. Make sure admin pages and auth pages still look and work as before.
5. Run `npm run build` and `npm run lint` and fix everything.
Summarize all files created/changed.
```

---

### Tips
- If something looks off, screenshot it and paste it in: "This is what I got vs. the reference. Fix the heart-rate bars to match."
- Ask it to commit after each step (`commit this step`), so you can roll back easily.
- If it drifts, remind it: "Visual redesign only, don't change logic or routes."
