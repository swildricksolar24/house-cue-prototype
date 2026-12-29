# Tasks, projects and service plans: the model

Agreed December 17, 2026. It replaces Plan with **Tasks**, keeps **Projects** for work with a pro, and adds **Service plans** for a pro on a regular schedule. Linking is the core of the design: every item says what it belongs to, and every link shows from both ends.

## Decisions so far

- **Tasks replace Plan.** Tasks are the maintenance plan made from the home and its appliances, plus tasks you add, reminders and follow-ups.
- **Only pros have projects.** A project is a pro doing paid work: **Service** (repair or upkeep, with Emergency as an urgent Service) or **Purchase** (something new bought and put in by a pro). Buying something yourself is not a project: it goes on the appliance's record (receipt, warranty), and a task can follow from it. Work you do yourself (DIY) is a task, never a project, for homeowners and landlords. The two turn into each other: Convert to Project on a task, Convert to Task on a project. A landlord's own upkeep is listed as Upkeep Tasks under their projects (C86, and a property's or unit's Projects tab), not counted as projects; Hire a Pro there turns one into a project.
- **A project can have tasks inside it** (approve the quote, clear the area before the visit, pay the invoice).
- **Recurring pro work is a service plan.** Each visit is its own project, linked to the plan's number ("SP-1042 · Visit 2 of 4").
- **Reminders and follow-ups are tasks.** A follow-up is always linked to its project; a reminder can link to anything.
- **A task given to a pro stays on the task list**, showing the pro and the project ("With Copperwick · visit Dec 3").

## The items and their numbers

Each item a person may mention (to a pro, to support, in a message) gets a short reference number, shown on its page and searchable everywhere.

| Item | Number | What it is |
|---|---|---|
| Property | (its address) | A home or rental |
| Room | — | A place in the property |
| Appliance or system | A-#### | Something in the home that needs care |
| Task | T-#### | Something to do, once or on repeat |
| Quote | Q-#### | A request for prices: who was asked, what came back, what you confirmed. Becomes a project when you choose a vendor |
| Project | PR-#### | A pro's paid work: Service or Purchase |
| Service plan | SP-#### | An agreement with a pro: tasks covered, how often, price, term |
| Invoice, payment | INV-, PAY- | Kept with the project |
| Document | D-#### | A file: receipt, warranty, permit, photo, policy |
| Message thread | — | One per quote, carried into its project (and one per service plan) |

## How they link

| From | To | How many | Example |
|---|---|---|---|
| Task | Property | exactly one | Every task belongs to a property |
| Task | Room, appliance | none or one each | "Replace HVAC filter" → AC / Heat Pump |
| Task | Project | none or one (now), plus past ones | Hired a pro: the task points to the project that does it |
| Task | Quote | none or one | "Request Quotes" on a task: the task shows Getting quotes, then follows the project |
| Quote | Project | none or one | Q-3109 → its project once a vendor is chosen |
| Project | Quote | none or one | None when booked directly (Book Again), or from a service plan |
| Task | Service plan | none or one | The plan covers this task from now on |
| Follow-up task | Quote or project | exactly one | "Follow up on the water heater quote" → Q-3098 |
| Reminder task | anything | none or one | "SRP rebate deadline" → the rebate; "Renew insurance" → the policy document |
| Project | Property | exactly one | One project per property; a pro at two homes means two projects |
| Project | Pro | exactly one | Only pros have projects |
| Project | Tasks it does | none or many | One visit can do the coil cleaning and the filter change (the agent's bundle) |
| Project | Tasks inside it | none or many | Approve the quote, pay the invoice, follow-ups |
| Project | Appliances | none or many | Serviced, or put in (a Purchase adds a new appliance) |
| Project | Service plan | none or one, with a visit number | SP-1042 · Visit 2 of 4 |
| Service plan | Tasks it covers | one or many | Quarterly pest control; AC tune-up each spring and fall |
| Service plan | Projects (visits) | many | One per visit, made from the plan's schedule |
| Document | Property, appliance, task, project, service plan | one or more | A warranty on the appliance and on the Purchase project that put it in |
| Coming replacement (Budget) | Appliance | exactly one | "Water heater · about 2028 · $1,650" |
| Coming replacement (Budget) | Purchase project | none or one | Hiring a pro for it; signed off, the old appliance is made inactive |
| Purchase project | Appliance replaced | none or one | The old one is made inactive (its history stays with it); the new one links to the project |

### Rules

1. **Both ends show the link.** A task shows its project; the project lists the tasks it does. An appliance lists its tasks, projects and documents. A service plan lists its tasks and its visits.
2. **Links follow the work.**
   - A project signed off marks the tasks it did as done, with the project's date, cost, invoice and photos on the task's history.
   - The next time of a repeating task is then set.
   - A cancelled project puts its tasks back to "To do" (with the pro and dates cleared), and says so on the task.
3. **A service plan makes its visits.** Each visit is a project made ahead of time (for example 30 days before), linked to the plan and to the tasks due by then.
   - Cancelling the plan cancels the visits that haven't happened. Its tasks go back to you, unless you hand them to another plan or pro.
4. **Removing something asks about its links.**
   - Removing an appliance offers to remove its tasks; its projects and documents stay, marked "appliance removed".
   - A replaced appliance is made inactive, not removed: its history and links stay, and its repeating tasks are turned off.
   - Removing a property takes everything with it (as now).
5. **Nothing is linked twice the same way.** A task has one project at a time. A follow-up has exactly one project.
6. **History is kept.** A repeating task keeps each time it was done, skipped or snoozed: who, when, and the project if a pro did it. This history feeds the Health Report and warranty claims.

## A task's life

- **Where it came from**:
  - *Maintenance plan* (from the home and its appliances; shows why)
  - *Added by you*
  - *Suggested by a pro*
  - *Suggested by the Agent*
  - *From a project* (follow-ups and steps inside a project)
- **Repeats**: once, or every N days, weeks, months or years, or by season. Each task is set to count from when it was last done (filters, cleaning) or to keep a fixed schedule (seasonal tasks).
- **Due date**: optional. With no due date it's "Someday".
- **Who does it**:
  - You
  - A household member, co-owner or caregiver
  - A tenant (rental)
  - A pro (through a project), or a service plan
- **States**:
  - To do, Due soon, Overdue
  - Snoozed until a date
  - Skipped (this time only; the next one follows the repeat)
  - With a pro (linked project)
  - Done
  - Turned off (stops repeating)
- **Snooze** moves this time by N days. **Skip** passes over this time. **Turn off** stops the repeat.
- Safety tasks (smoke and CO alarms, dryer vent, water heater relief valve) warn before a skip or a long snooze.

## Where links show in the app

- **Linked To is the same on tasks, quotes and projects** (`LinksField` in `_job-fields.tsx`, over the picker in `_task-link-picker.tsx`): Add Task, Edit Task, Request Quotes, Add Project, Edit Project, and Linked To on a task's page.
  - It lists the same kinds in the same order: Appliances, Rooms, Quotes, Projects, Service Plans, Documents, Budget Items, Tasks. The record itself is left out. Links are always optional, except a follow-up's quote or project.
  - **An appliance shows the room it's in**, before its model, in the list, on the links made, and wherever links are shown ("A-4834 · Water Heater (Garage)"). It's read as it is now (`linkPlace`), so it follows the appliance when it moves. Searching a room's name finds its appliances too.
  - **A room can be linked** on its own. It opens the room's page, and the room's Upcoming lists the tasks, quotes and projects linked to it. Add Task and Request Quotes on a room's page start linked to that room.
  - An appliance or room named in the words is offered under the links (Link Your Kitchen). A room isn't offered when an appliance in it is already linked.
  - Links come along when a task becomes a quote or project, and when a project becomes a task. A task's own quotes don't.
- **Every detail page** (task, project, service plan, appliance, document) has a **Linked** section: one row per link, with the item's icon, name, number and status, and the link opens it. **Link to…** adds one with a picker (search by name or number).
- **Lists** (Tasks, Projects, the Calendar, an appliance's history) have a **Linked to** column or line ("PR-2210 · Copperwick" or "SP-1042 · Visit 2"), and Filter can pick by it ("With a pro", "In a service plan", one appliance).
- **Search** (the side menu's search and each list's) finds an item by its number.
- **The Calendar** shows tasks on their due dates and every date on a project: each visit ("Visit 2: Front door sticks", "Return Visit: …"), the deadline, the day to check the work and the last payment, each opening the project on the tab it belongs to. A finished project keeps one line, on the day it was done.
- **Messages** about a project carry its number; a follow-up made from a message links to that project.

## Answered

1. **Repeats** are set per task: counted from when it was last done (filters, cleaning) or kept to a fixed schedule (seasonal tasks).
2. **Who sees what at home.**
   - Household members (including co-owners and caregivers) see everything: tasks, projects, quotes, invoices, documents and messages.
   - A tenant sees that a task went to a pro and whatever they need for it: the pro, the visit time, what to prepare, and the status.
3. **What a pro sees.** Only their project: the tasks it does and the appliances involved, never the rest of the homeowner's tasks.
4. **Reference numbers** show wherever they're needed to link things:
   - detail pages and the Linked sections
   - the Linked to line in lists
   - messages, visits and invoices
   - the Link to… picker and search

   They're not on every row by default.
5. **Replacing an appliance.**
   - When a Purchase project replaces an appliance, the old one is made **inactive**. It keeps its own history and stays linked to its tasks, projects and documents.
   - The new appliance starts fresh, linked to the Purchase project that put it in.
   - The old appliance's repeating tasks are turned off. The new one gets its own from the maintenance plan.
6. **Budget is not a task.**
   - A coming replacement stays a Budget item (an Estimate until there's a quote), linked to its appliance.
   - Hiring a pro for it makes a Purchase project, which links back to the Budget item.
   - When that project is signed off, the item leaves the budget and the old appliance is made inactive.

## Built so far (December 17, 2026)

- Tasks replaces Plan (menu, property tab, phone tab): numbers, Type, Linked to, repeats, statuses, Add task, and the task page's Schedule, Linked and History (`_tasks.ts`, `_task-dialogs.tsx`, C11, C12). The Calendar takes its tasks, reminders and follow-ups from it.
- Not yet: projects and service plans as their own records (PR- and SP- numbers on their pages, the tasks they do listed on them, one project per visit), Budget items linking to Purchase projects, and the tenant's and pro's views.
- **The task page, laid out like an appliance's** (C12): the title with a pencil (Edit Task) and its status, ‹ 1 of 31 › at the right (the appliance page's); under the title Priority, Due Date (with how soon: 17 days overdue in red, Today, Tomorrow, In 10 days), Repeats (Doesn’t repeat) and Remind Me (1 day before, with the next one under it), each an icon and what it's set to; each opens Edit Task at that field (the only place they change; the pencil opens it at the top); then the tabs. **Overview**: Details on one line at full width (two columns on a phone): From, Appliance (read only, its name opens the appliance, with its model under it; changed in Edit Task, on any task), Location (where the appliance is, a room linking to its page), Who Does It (with its time and cost) and Last Done, then **Linked To** at its foot, as Guides are in Steps: Linked To (and how many) with an Add Link button that drops down what the task can be linked to (projects, service plans, documents, budget items, grouped, searchable, with buttons to show one kind at a time: All, Projects, Service Plans, Documents, Budget Items, each with how many; pick several), each link a row (type and number, title, detail; the title opens it, × unlinks it); Actions’ Link To… opens the same dropdown. Then Steps (when it has them: the safety note; **Guides**, the videos and manuals that show how (HouseCue's for the plan's tasks, samples on Clean Dryer Vent and Replace HVAC Filter; Add Guide takes a YouTube, Vimeo or other web link, its title looked up, with a transcript you paste, or one of the property's documents; the pencil replaces or removes one); then each step ticked off as you go, with its links into the guides (▶ Watch 2:15, Manual p. 14, × to unlink) and its photos and videos beside it; + adds a photo or video, or Link to a Guide (a time or page); opening a photo shows it large with Replace and Remove). A video plays in a pop-up beside its transcript (searchable, a line jumps the video there; YouTube and Vimeo in their own player, the samples in a stand-in), a manual opens at its page, a PDF or web page opens in a new tab. Transcripts: in full for HouseCue's own videos and text you paste, key moments only for someone else's video (_guide-data.ts, _task-guides.tsx) and Notes (the shared Notes table, see screens.md), with **Actions** beside them, all in sight and in Title Case (Mark Done, Snooze, Skip This Time, Change Schedule, Link To, Get a Pro, Do It Myself, Order Part when the task needs a known part (a pop-up with the part, its price, Buy from Partner and Copy Part Name), Get a Service Plan, Turn Off; below Steps on a phone, Mark Done at the bottom). There is no What to Do list or Steps tab. **Documents** (was Files: photos, videos, documents and links, and the steps' photos), **Conversations** (with pros about the task, its project or its appliance) and **History**.
- **Types on screen are Task, Reminder and Follow-up**, the three Add Task offers: a maintenance plan task (Upkeep inside) shows as Task (`typeLabel` in _tasks.ts), in the Tasks table, its filter and search, and on rooms and appliances.
- **The task page shows its type beside the title** (Task, Reminder or Follow-up, with Add Task's icon) in place of the status; how soon it's due is under Due Date.
- **Tasks table: how soon it's due under the status** (To do, Due soon, Overdue, Snoozed): "17 days overdue" in red, "Today", "Tomorrow", "In 12 days" (`dueSoonText` in _tasks.ts).
- **From a task, the appliance and the room keep the task in the breadcrumb**: Tasks / T-8305 / Water Heater, or Tasks / T-8305 / Garage (?from=task&back=<task page>&tref=); Back returns to the task, and the appliance has no Previous and Next.
- **Actions stays in sight, on every tab** (Overview, Documents, Conversations, History), at the right: see Actions, always at the right edge, below.
- **A guide's transcript fills itself in** when a YouTube or Vimeo link is added (from the site's captions; the prototype writes one from the task's steps); it can be edited, and is labelled "From the video's captions" unless you change it.
- **Add Task and Edit Task: Links** (was a Project detail): an Add Link button drops down what the task can be linked to (appliances, rooms, quotes, projects, service plans, documents, budget items, tasks; search, or a button per kind; pick several); each is listed with × to remove it. A follow-up must link its project. Edit Task unlinks the ones taken away and links the new ones, each logged in History (_task-link-picker.tsx).
- **The Add Task and Edit Task form, in cards** (FormDialog `sectionsLayout="cards"`: the form on the page colour, each section a card with its title and a line on what it's for; a card with nothing to fill in for the type is left out):
  - **What**: the name, with suggestions under it as you type; Type and Priority (side by side where there's room).
  - **Who and Where**: Property (only with more than one; starts on the current one) and, for a task, Who Does It: Me, the people the property is shared with (accepted), a long-term rental's tenants, or A Pro, with a line on what that means. Changing the property drops someone who isn't there.
  - **Linked To**: what it's for (a follow-up's project, a reminder's policy, a task's appliance).
  - **The Follow-up** (Waiting On; Follow Up By and Who Follows Up) or **The Reminder** (About).
  - **When**: the date (Due, or Follow Up On), Remind Me or Alerts right under it, Remind Me By (In the App, Text, Email; several, one always picked) and Repeats with its switch (no longer an Add Details chip).
  - **More**: Add Details: Amount and Notes & Files, on every type. There's no Steps here: steps are written and changed on the task's page (Edit Steps). A common task picked with Use It still brings its steps.
  - The summary by the buttons says what will be added: "Follow up Mon, Nov 23".
- **The form fills itself in** (_task-smart.tsx; nothing changes until you tap):
  - **Dates in your words**: "Jan 15", "1/15", "tomorrow", "next week", "next month", "in 30 days", "Friday", "end of month" (with on, by or due before them). From what you typed: Due Fri, Jan 15 · Use It, which also takes the words out of the name.
  - **Type words**: renew, expires, deadline, pay, bill, registration or appointment suggest Reminder; follow up, check back, chase or nudge suggest Follow-up (Use These sets both).
  - **Common home tasks** (gutters, smoke and CO alarms, water heater flush, HVAC filter, dryer vent, dishwasher filter, range hood, fridge coils, fire extinguisher, grout, GFCI outlets, irrigation, pool pump, garage door): the match shows with how often, its steps, Safety and about what it costs; Use It fills in the name, Task, the appliance (when you have it), the repeat, the steps, High for safety and the amount. With no name yet, linking an appliance suggests its common tasks. Not on a follow-up.
  - **A task you already have**: the same words as one on your list (not done) shows "You already have Flush water heater, due Thu, Dec 3." with Open It. Edit Task leaves the task itself out.
  - **Safety words** (smoke, carbon monoxide, gas, dryer vent, relief valve, GFCI, extinguisher, breaker, electrical panel, chimney, furnace) make it High, with "High, as it keeps your home safe." until you pick a priority yourself; the task is saved as a safety task (the warning before skipping or snoozing it).
  - **A follow-up's project** fills in Waiting On from its stage (Quote while quotes are coming, Visit date once a visit's booked, Invoice when it's done), the name ("Follow up on the water heater replacement") and Follow Up On 3 days on, where they're empty, with "Filled in from PR-2214: …" under Links.
- **Edit Steps** (the task page's Steps): drag a step by its handle (⋮⋮) to move it, or focus the handle and use ↑ and ↓ (it's announced: "Step moved to 3 of 5."); × removes a step; Add Step adds one. Was Move Up and Move Down buttons.
- **Tasks link to tasks**: Add Link lists Tasks too (last, with Tasks and how many among its buttons; the task itself left out), each "T-5102 · Replace HVAC filter" with its type and when it's due. A link between two tasks shows on both, with each one's name and date as they are now, and is logged in both Histories; unlinking it from either takes it off both. On **Tasks** (the list, web and phone) each task's linked tasks are a line under its name, "Linked: T-5102 Replace HVAC filter, T-7343 Test smoke alarms +1 more", each opening that task (+1 more opens this one); the Linked To column leaves tasks out, and its filter has Task for a task linked only to tasks.
- **Request Quotes on a task** replaces Get a Pro and Make It a Project (December 22, 2026), which did nearly the same thing. It opens the Request Quotes pop-up over the task, filled in from it: its name, appliance and other links, due date as Want Project Completed By, steps and notes. Once it's sent or saved as a draft the quote is linked to the task; asking again opens the same draft.
- **Follow-up and reminder pages follow the form**: each opens with its own card, as Add Task has The Follow-up and The Reminder sections. **The Follow-up** starts with a line, "Waiting on the quote from Copperwick Pipe Co. for the water heater replacement." (the pro opens your conversation, the project its page), then Waiting On, Follow Up By (you or the Agent), Project, Last Reply, the reply and nudge prompts, and their latest reply. **The Reminder** starts with "Renewal: Home insurance policy ends Jan 15, 2027.", then About, Amount (only when there is one), Remind Me By, and what the linked document says. Details under it is just From (with Amount on a follow-up, and Last Done on a reminder that repeats or has been done) and Links. Alerts are no longer shown twice. In the strip under the title, a follow-up's date is Follow Up On, and Repeats shows on a follow-up or reminder only when it repeats.
- **Edit Steps is a pencil** beside the Steps title (a plus when there are none yet), like Edit task beside the task's name; Clear Ticks stays on the right.
- **Request Quotes leaves nothing behind unless it's saved**: nothing is kept until Save Draft or Request Quotes, so closing the pop-up any way changes nothing.
- **Cost when it's done**: a task with an Amount (what you expect it to cost) asks What Did It Cost? on Mark Done (the amount filled in; empty is fine). It's kept on the Done entry in History ("Cost $210 (expected $180)"), and Details shows the amount with the last cost under it.
- **The task page** shows Who Does It (yours over the plan's DIY or Pro) and (no Property in Details: the property picked at the top says which it is), under Remind Me, how you're reminded when it's more than in the app.
- **Remind Me** (a task or follow-up) shows once there's a date, with the same chips as a reminder's Alerts: On the Day, 1 Day Before, 3 Days Before, 1 Week Before and Other… (a number and Hours, Days, Weeks or Months before), several at once. There's no None: one always stays picked, and a task or follow-up with none saved is reminded 1 day before. Change Schedule uses the same chips. A task's reminders and a reminder's alerts are the same list (`alerts`, codes like "1d", "12h"; an older Remind Me in days reads as one). The task page's strip says Remind Me with the next one under it.
- **Amount on any task** (Add Details): it shows in Details when set. A reminder's amount shows in Budget as a Bill; other tasks show there with their usual cost, from $50.
- **Each type has its own Overview** (_task-kinds.tsx). Only a Task has Who Does It, Steps, Guides, Request Quotes, Do It Myself, Order Part and Get a Service Plan.
- **A follow-up is about a pro.**
  - Details shows From, Pro (opens your conversation), Project, Waiting On (Quote, Visit date, Invoice, Warranty papers, Call back, or Other with your own word) and Last Reply ("6 days ago"), then the pro's latest words.
  - **A pro on HouseCue is followed up in the app**: it's always a message in your conversation, so Add Task and Edit Task only ask **Who Follows Up** (Me or The Agent). **Follow Up By** (Text, Call or Email) shows only when the linked project's vendor isn't on HouseCue (`offHouseCue` in _task-kinds.tsx).
  - The first button follows them. **Message Pro…**, **Text Pro…** or **Email Pro…** opens a message written for what you're waiting on, which you can change (a text says the pro's phone; a text or email leaves a line in the conversation and a copy of the message). **Call Pro…** shows their number (tap to call) and what to ask, then Log the Call saves what they said in the conversation. With **The Agent**, the button is Have the Agent Follow Up Now: the Agent sends it for you ("the HouseCue Agent here for Marty"), with a line saying how, and Nudge Again becomes Have the Agent Nudge Again.
  - Sending posts to the project's conversation (or starts one), opens it beside the page, and moves an earlier due date to 3 days out. History logs "Messaged the pro".
  - When the pro answers, the page asks "Got the quote?" with Yes, Mark Done and Not Yet.
  - After 3 days with no answer, it offers Nudge Again and Ask Another Pro.
- **A reminder is about a date.**
  - Details shows About (Renewal, Deadline, Expiry, Payment, Appointment, or Other with your own word), Amount ("Shows in Budget") and Alerts (several, with the next one under it).
  - **In Add Task and Edit Task** a reminder must have its day: Due has no Someday. Alerts are On the Day, 1 Day Before, 3 Days Before and 1 Week Before, plus Other…, which takes a number and Hours, Days, Weeks or Months before (Add Alert); your own show as chips beside the others. Amount is an Add Details chip.
- **Other, in a word of your own** (About on a reminder, Waiting On on a follow-up): picking Other asks what it is, and is required. The word is saved and offered as a choice from then on (`ownChoices`, `addOwnChoice` in _tasks.ts). A reminder About of your own gets the default buttons for the day.
  - Then comes what the linked document says: provider, number, end date, amount, what's needed, phone (a tel: link) and website.
  - In Add Task, linking a document with an end date fills in the due date ("From the policy: the day it ends").
  - The first button fits what it's about:
    - Renewal: Renew… (the facts, Copy the Number, Mark Renewed) and Shop Around (Agent, the message written).
    - Expiry: Book a Check Before It Ends, and File a Claim….
    - Deadline: Send the Paperwork.
    - Payment: Pay….
    - Appointment: Add to Calendar (a calendar file).
  - Call <provider>… is under the first button.
- **A reminder with an amount is a Bill in Budget** (Budget is one plan by when).
- **Steps are yours on any task.** Add Steps or Edit Steps lets you add, reword, reorder and remove them. A plan task starts with the plan's steps, and ticks stay with their step. The Tasks table shows "2 of 6 steps" once one is ticked.
- **Request Quotes** (a task's actions, after Order Part) opens the pop-up with the task's steps, notes and links filled in, and links the task to the quote once it's sent or saved as a draft.
- **Actions run from the task itself to getting help**: the main button and Mark Done, then Snooze, Skip This Time, Change Schedule and Link To; then doing it yourself (Do It Myself, Start Check-Up, Order Part), then help (Ask Another Pro, Shop Around, Call <provider>, Request Quotes, Convert to Project, Get a Service Plan); Turn Off last.
- **Convert to Project** (a task's actions, right after Request Quotes) is for when you already know who is doing the work. It asks for the vendor first (Add Project's list, or Vendor Not Listed?), then an optional visit, agreed price and spending limit, and Want Project Completed By when the task has no due date. The name, place, details, links, due date, priority and files come from the task. A quote draft already started for the task becomes the project. The task stays open and linked to the project, so its schedule isn't lost; Request Quotes and Convert to Project are then no longer offered. No Vendor Yet? Request Quotes goes to the request form. Tasks and subtasks only, not reminders or follow-ups. If that project is cancelled, it stays linked and the task offers both again.
- **Convert to Task** (a project's Actions, `_convert-project.tsx`) is for when you'll do the work yourself. It's offered until the pro sets off, and after the visit was cancelled. It cancels the pro's visit, releases the hold and closes the project; one with a vendor not on HouseCue says to tell them yourself. A project that came from a task still on your list goes back to that task, so there aren't two. Any other opens Add Task filled in: name, appliance, deadline as the due date, priority, details, files, links and a link to the project. The project then says it's a task now, with See the Task and Bring Back the Project (which turns off a task made for it). It's logged in the project's Activity.
- **Edit Task shows Type on every task**, a maintenance plan task too (Task, and it can be changed to a Reminder or a Follow-up).
- **Appliances are linked with Add Link** like the rest (Add Task, Edit Task, Link To): Appliances is the first kind in the picker, with its own filter button. The form has no Appliance or System detail any more: the first appliance in Links is the task's appliance (shown under Details as Appliance, with its model and Location); swap or remove it in Links. Any other appliance is listed in the task page's Links, each with × to remove it. Add Task on an appliance's page starts with that appliance in Links.

## Actions, always at the right edge

Projects, quotes and tasks share one Actions (`_actions-rail.tsx`), so what you can do is in the same place whatever tab you're on.

- **Web:** a column at the right of every tab (`PageTabs`' `side`): the next step, then **Message the Pro** as a button (Ask All Vendors on an open quote), then the rest as rows. It sticks under the title and tabs and scrolls inside itself on a short window. An action that only opens the tab you're on is left out there (`tab`).
- **A project's rows are in three groups**, under the next step and Message (`group` on an `ActionRow`), in this order: **This Project** (reschedule, goals, files, edit and the rest), **Payment** (Pay the Pro, Change the Card, Add a Tip; Log a Payment for a vendor not on HouseCue) and **Your Pro** (Give Feedback to the Pro, Leave a Review, Ask for Extra Work, Something's Wrong, Report a Warranty Problem, Book Again). Pay the Pro and Leave a Review are there from booking, grayed out with what they wait for. The slim strip shows a line between groups.
- **Slim strip:** on a quote's Quotes tab, which needs the width to compare, and in a narrow window, it's a strip of icons, each named on hover. The top one opens them all over the page; Esc, × or a click away closes it.
- **Phone:** the next step stays at the bottom of the screen on every tab, with Message and **More Actions** (a sheet with the rest) beside it (`PhoneActions`).
- **Buttons about one thing stay with it**: Verify and Flag on a line of work, Approve on an extra charge, Choose on a quote.
- **What moves the work along is a button, not underlined text** (See the Work, See Payments, Review Change, Compare Side by Side). Snooze, Ignore, Undo, Decline and Remove stay quieter; the name of a record stays a link.
- **Writing to a pro on HouseCue always happens in HouseCue.** There's no Call button, and their phone and email are shown but aren't links. Check In With the Pro, asking for a photo and asking about a charge open the conversation once they're sent. A vendor who isn't on HouseCue has Call the Vendor and Email the Vendor instead, as there's no conversation with them.
- **Message isn't repeated** on the page: not in the next step, Your Pro, Activity or Conversations.

## Subtasks (December 22, 2026)

A subtask is a task of its own, linked to a parent task. The parent can't be marked done until every subtask is. The model is in `_tasks.ts`: `CustomTask.parent`, and `Task.subtasks` / `Task.subtasksOpen`, worked out in `useTasks`.

- **Adding.** The Subtasks card sits under Steps on the task page (C12). Add Subtask (there and in Actions) opens the Add Task form as Add Subtask (`AddTaskDialog` with `parent`, saved by `addSubtask`), with every field but Repeats. It starts with the parent's appliance, property, priority and date. The parent's History notes it.
- **Deleting.** The bin on a subtask's row on the parent deletes it for good, after asking (`deleteSubtask`). It no longer holds the parent up, and the parent's History notes it.
- **Ticking off.** A tick on the card marks a subtask done (`completeTask`), and taking the tick off opens it again (`reopenTask`). A subtask with an amount opens its page instead, to ask what it cost. Mark Done on a subtask's own page goes back to the parent, with a note.
- **The parent waits.** Mark Done is grayed out on a parent with subtasks still open, with a note under it ("2 subtasks pending") that goes to the Subtasks card. On a reminder or follow-up the note is in the Mark Done row. Marking it done another way (a reminder's Mark Paid or Mark Renewed) shows a warning on the card naming them. `completeTask` won't record it either, and the Tasks banner says "Not done yet".
- **One level.** A subtask has no Subtasks card. Its Details show Subtask Of (the parent's page), and its breadcrumb goes through the parent by number: Tasks / T-#### / T-####.
- **Repeating.** When a repeating parent is done or skipped, its subtasks open again, due on its next date (`reopenRound`). A subtask is done once per round; it has no repeat of its own, so Repeats isn't in its form, Change Schedule or the strip under its title.
- **Tasks table.** Subtasks aren't listed on their own. A parent shows "2 of 3 subtasks"; click it to show them indented under the parent, done ones as Done. The table does this through DataTable's `page`, and the phone list and calendar in `rowsList` and `calendars`. Search finds a parent by its subtasks' names. On the calendar, open subtasks show on their own days.

## Quotes and projects are separate (December 22, 2026)

A **quote** (Q-####) is for deciding; a **project** (PR-####) is for the work. A quote becomes a project only when you choose a vendor. This replaces the short-lived "quotes belong to projects".

- **From a list:** a row opens a flyout for a quick look, with Visit Full Page (`docs/screens.md` Tasks, quotes and projects at a glance). On the page, ‹ 2 of 7 › goes through the open ones, or the closed ones when it's closed.
- **Quote:** Requested → Quotes In → Vendor Chosen (`screens/homeowner/_quote-page.tsx`). Tabs: Details (everything on the request, who was asked, notes), Quotes (a card each, then Compare: up to 4 side by side), Agent's Advice (`_agent-advice.tsx`: the agent speaks to you by name, its pick against the cheapest quote and on what you said matters, and what would change its mind; `_agent-take.tsx`: My Take on Each Quote, a flyout opened from the agent's pick and from the Quotes card, where Review Quote takes its place with a Back button (its view in short, what it likes, what gives it pause, what it doesn't know yet; also Your Agent's Take in Review Quote) and Agent's Read on the Job, on Details after Your Request (what they'll do, is it worth it, if you wait, how you'll know it was done right), with Give Feedback so your agent does better (`_agent-feedback.tsx`; also on What Could Raise the Price and on each take, each kept on its own); one card for the fair price, your quotes on it, and what repairing, replacing or doing it yourself costs, from `_quote-advice.ts`; then questions to ask), Messages, and Confirmations (everything you approved and when: details shared, estimate visits, your choice).
  - **Switching quotes:** ‹ 2 of 9 › at the top right, as on a task, an appliance and a project (all four: `_record-steps.tsx`), goes through the Quotes list in its order, on the same tab. Drafts are left out (they open the form), and it isn't there on a quote opened from a task.
  - **Next step** (the banner under the bar) has an × on the quote's page. It stays closed until there's a new next step. When it waits on you, the × ignores it and a clock beside it snoozes it (Snooze and Ignore, below); on a project they show only then. Its buttons sit beside the text, move under it as the banner narrows, then stack (by the banner's own width, on the project's page too).
  - **Your Request** (`_request-details.tsx`): every answer from Request Quotes, in the form's order and sections, with what was left out shown as Not set or None added. The pencil beside the title edits it. No property (the menu and breadcrumb say it). How old the request is shows here only, not beside the status (`ageText`).
  - **Who Was Asked** (`_quote-vendors.tsx`): each pro with who picked them (You picked, Agent recommended, You recommended), Used before or New to you, Favorite, their work, rating, distance and price level, and where their quote is (opened it or not, nudged, or the price, first visit and warranty). Nudge reminds one, once; Nudge All everyone still to answer. A reminder goes to their conversation and Notifications.
  - **Pro profile and quote review** (`_pro-flyout.tsx`, in `shells/Flyout.tsx`: a panel from the right, a sheet on the phone; Esc closes, ← and → or the arrows go through them). A click on a pro opens the profile: a Favorite button and View Full Profile, why they were asked, then the company first: About (with phone, website and email) and Checked by HouseCue; then past jobs with you, What Homeowners Said (the scorecard) and Reviews: the Google rating with a link to read them there, what people like and common complaints (`useThemes`, which follow the scorecard so the two agree; how often, not counts), your review and the two latest. The full profile has the same order. It's for deciding; the full profile (C15, `?pro=<name>`) has every check, more reviews, what Google reviews say and how to report them, and its breadcrumb goes back to the quote with the flyout open (`?see=<name>`, `&open=quote` for their quote). My Pros is where the list itself is managed. Taking a pro off favorites changes who is asked first next time, not this request. Review Quote opens the quote in full: price against the others and the usual range, breakdown, how it does on What Matters Most, what's in and out, terms, what to check, then Choose, Ask a Question, Estimate Visit and Decline.
  - **Your Questions** (`src/app/questions/`): what you ask vendors is a list on the quote, not only messages, so every vendor answers the same questions and you compare the answers. `store.ts` keeps the questions, the answers (Yes, No, Costs Extra with an amount, or words) and who each was put to; `agent.ts` works out what your agent would ask next; `Questions.tsx` has the shared parts; `_quote-questions.tsx` has the homeowner's.
    - **Your agent writes them.** From the request (what's wrong, the deadline, what matters most, the appliance's age), the quotes (a short warranty, a deposit, a price far from the rest, a missing check) and the answers (a no or "$45 extra" brings a follow-up). Each says why, and which vendors it's for when it isn't everyone. Up to three are marked Recommended and come first: safety, a repair on something worn out, who's in your home, or money you could lose (`STAKES` in `agent.ts`). Generate More Questions brings the next ones. Once a vendor is chosen, it asks about the visit instead.
    - **Where you ask:** Ask Before You Choose, on Details and on Agent's Advice; Ask All Vendors in Compare, with a button for your agent's follow-ups; the last step of Request Quotes; and Ask a Question on a quote or in a vendor's chat, which first asks who comes up with the questions, your agent or you. Writing your own, your agent offers to add a few, and says so when the quote already answers it.
    - **Where they answer:** on the quote builder (V10) or in the conversation (V15); Today (V08) and Follow Up (V09) say how many are waiting. What the quote already says is filled in. You can add an answer they gave by phone, and the vendor confirms it.
    - **Where you read them:** Your Questions in Compare (Answers In has one Nudge per vendor), Review Quote, the Choose pop-up, and What They Agreed To on the project.
    - A request you handle yourself shows your agent's ideas only after Get Ideas From My Agent.
  - **Get More Quotes** (`_more-quotes.tsx`): how many more (1 to 5), what matters most (starts on the request's own; a change updates the request and tells the vendors who have it), and who picks: your agent (it names who it would ask) or you. On one you handle yourself, only you pick.
  - **Recommend a Pro** (was Add a Pro You Know): invites a pro who isn't on HouseCue, with this request as their first. They're listed as Invited to join, and in My Contributions (C91), until they join (the helper menu's Recommended Pro Joins); then they can quote. One already on HouseCue is just asked for a quote.
- **Project:** Booked → Work → Verify → Paid (`_project-page.tsx`): the visit, checklist, change orders, payments, invoice and warranty. ‹ 2 of 9 › at the top right goes through the Projects list, current ones first, then past; an emergency has a page of its own, so it's left out.
- **Choosing a vendor** is one confirmation: price, scope, visit time and the hold on your card. It creates the project, carries over the photos, messages and accepted quote, and tells the other vendors. The quote stays in the record, read-only, with a link to its project, and leaves the Quotes list's open ones.
- **Estimate visits** stay with the quote; they are not projects.
- **If the vendor falls through** (Cancel the Visit), Pick Another Vendor reopens the quote with that vendor marked declined.
- **Add Project** (`_add-project-dialog.tsx`) is the main button on Projects, for work with a vendor you have already picked. It needs a name and the vendor: one from the list (the ones you have worked with or starred first, then the rest on HouseCue: `_known-vendors.ts`), or Vendor Not Listed? with the business name, a contact name (optional) and a phone number or an email (one is enough). Everything else is optional; without a visit the project says Visit not set and its next step is Set the Visit Time. A vendor on HouseCue is paid through the hold on your card; one who is not is paid directly, and the project is Tracking Only (see A vendor who isn't on HouseCue, below). No Vendor Yet? Request Quotes takes everything filled in, photos too, to the Request Quotes pop-up (`keepTyped`, `typed=1`).
  - It is one page of cards, not steps, and asks about the job the way Request Quotes does (shared fields in `_job-fields.tsx`). **The Job:** name, Kind of Work (suggested as you type; the vendor's trade is added when you pick them), details, Photos, Video and Sound. **Linked To** (optional). **Vendor and Visit.** **Price and Deadline:** agreed price, Want Project Completed By. **More**, under Add Details: Spending Limit, What Matters Most (any number), Before They Visit, Priority, Notes & Files. An appliance or a room is never required: link one under Linked To if there is one. Edit Project has the same Linked To (it was one Room or Appliance).
  - The deadline, spending limit and what matters most become the goals your agent watches. Nothing about finding or comparing vendors is asked: no number of quotes, no Get Quotes Within, no questions for vendors.
- **Request Quotes** (`_request-quotes.tsx`) is the second button on Projects and the main one on Quotes. It is one pop-up laid out like Add Task, over any page, in three steps named at the top. Continue checks a step and goes on; Back, or a finished step's name, goes back with everything kept; Save Draft is on every step. Edit Request is the same form on one page.
    1. **The Job**: What You Need, Linked To, and A Few Questions From Your Agent.
    2. **Vendors and Timing**: What Matters Most, Who Gets It, When and More, filled in from your usual choices.
    3. **Review and Send**: your request at a glance (Edit goes back to its step) and Questions for Vendors.
  - **A Few Questions From Your Agent** (`questions/homeowner.ts`, `_request-steps.tsx`): up to three quick ones about the job, each answered with a tap or skipped, once you stop typing. They follow the words, the kind of work and the linked appliance, and never ask what you wrote or what's on its record. Vendors see the answers; they show on the quote's Details and the project. An answer that can't wait ("Yes, Right Now") sets Priority to High in step 2, says why, and offers a finish date two days out; a priority you set yourself isn't changed. When you handle it yourself, they show only after See What My Agent Would Ask; with the agent paused, not at all.
  - **What You Need**: a name and the kind of work (both needed), details, photos, a video and a sound. It doesn't ask for a room; one can be linked under Linked To.
  - **Kind of Work** can be more than one, from the full list in `_work-kinds.ts` (28 kinds, also used by Add Project, Edit Project and Search Vendors; each has its own words and vendors in `_finding-pros.ts`). The ten most common show first, with any others picked or suggested; **More** shows the rest and Other (`_kind-chips.tsx`, also on Add Project and Edit Project). Other opens a box for your own words, with a comma between more than one; they show on the quote like the rest. What you type suggests one: green, with a dashed edge and a sparkle, and a line says why. The ones you pick are blue with a tick. Changing the words changes only the suggestion, and erasing them removes only the suggestion; yours stay. Tapping the suggestion takes it off until the words are erased. Vendors for every kind are asked.
  - **Linked To**: the same list as tasks and projects (Where links show in the app). Vendors see the details of what's linked, never your budget or other quotes.
  - **What Matters Most**: at least three (needed to send; a draft can wait), and as many more as you like, numbered in the order tapped, of Price, Quality of Work, Warranty, Timeline, Responsiveness, Reviews and Experience, Licensed and Insured. Vendors see them all. The Agent's Pick weighs them, the first the most and any after the top three a little, and Compare marks their rows (Your #1).
  - **Questions for Vendors** (step 3): what your agent would ask, from the request and your answers, its best three ticked, and your own. They go with the request, and each quote comes back with the answers. Going back and changing the request updates your agent's; yours stay. When you handle it yourself, none are ticked and the ideas show after Get Ideas From My Agent. Edit Request doesn't show it.
  - **Who Gets It**: My Agent Handles It (choose 1 to 5 quotes; your favorites in those kinds of work start ticked and can be unticked, and the agent finds new vendors for the rest) or I'll Handle It (only the vendors you pick are asked, at least one; no pick, advice or follow-ups from the agent). It can be switched later in the quote's Actions.
  - **Search Vendors** (`_vendor-picker.tsx`), under either choice, opens in place: one search over name, kind of work, services, city and languages; Kind of Work They Do (one or more chips, the ten most common then More; starts on the request's kinds, and All shows everyone), Distance and Rating; Licensed and Insured, In Network, Replies Within an Hour, 24/7 Emergencies, Worked With You and Favorites; sorted by Best Match, Nearest, Highest Rated or Lowest Price Range. Best Match puts the vendors you know, well rated and close first, and counts What Matters Most. The ones picked show as chips above it.
  - **When**: Priority (High, Normal or Low; Normal to start, or the task's own; vendors see it), Want Project Completed By (the work, not the quotes; "Deadline" at the top of the quote and the project), When You're Home, Get Quotes Within. When You're Home (`_home-times.tsx`) is said one of two ways. **Days and Times**: days of the week with a from and to time, as many sets as needed (Mon and Fri mornings, Tue and Thu afternoons), plus exact dates; the days left out are named, and times already booked on the HouseCue calendar aren't offered. **Use My Calendar**: connect Google, Outlook or Apple in place, set the days and hours you're fine with, and vendors are offered what's free (never what's on it). A new quote starts with your usual times from **Settings, Availability** (`prototype/availability.ts`; the same ones show in Agent Preferences and Connect Your Calendar); a change on a quote stays on that quote unless you tap Save as My Usual Times. Estimate visits (C49) offers only those times. Get Quotes Within has Other: a number of hours, days or weeks. **More**: Budget, Before They Visit, Notes & Files.
  - **Your usual choices** (`prototype/quoteDefaults.ts`, fields in `_quote-choices.tsx`): how many quotes (1 to 5; 5 until changed), Get Quotes Within, What Matters Most and who handles it are set once in **Settings, Quotes** and start every new quote. Agent Preferences (where your top 3 replaces Price vs quality), Agent budget, a property's Settings tab and the agent's Memory page show the same ones. A change on a quote stays on that quote; once something differs, Save as My Usual Choices at the end of When keeps it for the next ones. A saved draft or sent quote keeps its own. A paused agent means you handle it, whatever the setting. The name, kind of work, photos, finish date and budget are asked every time.
  - **Save Draft** keeps it under Quotes and on its task; its row opens it again. Its chip says **Draft** everywhere it's listed (Quotes, Plan, its task's Links, an appliance, a room, its summary pop-up) and beside the form's title when it's reopened, until it's sent (`OWNER_STAGE_LABEL` in _owner-jobs.ts). Edit Request on a sent one opens this same form, filled in, for a request you made or a sample one (`RequestQuotesDialog project`). Who Gets It lists the vendors already asked (they stay asked) and can add more; a request still waiting on your OK has no Who Gets It.
  - **Vendors hear about changes** (`_request-changes.tsx`): saving Edit Request, or a new Deadline, puts a line saying what changed in each asked vendor's conversation and in the pro's Notifications (V23, opens in Messages); one who has quoted is asked to check the quote still stands. Vendors you declined aren't told, and a changed budget or who handles it is never sent. It's logged under Confirmations. Once it's a project, its vendor is told about a new deadline.
  - **Changing a sent request doesn't change who was asked** (`OwnerJob.sentAs` keeps what it said when it went out).
- **Tasks, Quotes and Projects are one look** (`_record-table.tsx`): the search, Filter, Sort and buttons stay pinned while the rows scroll; each row is an icon, the name, and its priority dot and number. Projects (`_projects-table.tsx`) is one table that starts on the active ones; closed ones come after them with Show: All, faded, newest first (see Active, Closed or All).
- **Projects without a quote:** Add Project, Book Again with a pro you know (one confirmation), and service plan visits. They say "None · added by you" or "None · booked directly" where the quote would be.
- **Follow-ups** can link to a quote or a project.
- **Shared code:** numbers in `_record-refs.ts`, what was done this visit in `_project-state.ts` (`hc-project-state`), cards both pages use in `_project-parts.tsx`. C18 opens the quote or the project for `?job=<id>` (`&view=quote` shows the quote behind a project).
- **Getting there:** Quotes has its own icon (`quote`) and its own place in the side menus (in a property's menu, after Tasks and above Projects, with one property too); on the phone, Projects has a Projects / Quotes switch. A tenant's list is unchanged: status only.

## Where a quote stands, for both sides (December 23, 2026)

Shared code in `src/app/standing/`: `rank.ts` (places), `interest.ts` (homeowner interest), `feedback.ts` (reasons and tips), `store.ts` (what the pro sent, how often a quote was opened), `parts.tsx` (the place tag, the interest bars).

- **One request, two sides:** `screens/vendor/_pro-live.ts` reads the homeowner's own records for the signed-in pro (Copperwick Pipe Co.): Q-3109, Q-3098 and any request sent this visit with them on it. Requests (V09) lists them first; V10 `?request=<id>` is one page from the request to the decision (`_pro-live-pages.tsx`). A request sent this visit waits for the pro to quote from their side; the Quotes Arrive helper still answers for them. The other rows on V09 are drawn samples.
- **What the pro sees of a request:** the details, the homeowner's answers to their agent, what matters most in order, the finish-by date, when they're home, photos, and the questions to answer. Never the budget or, before booking, the street address; notes for the visit show once it's booked.
- **Places:** each quote's place (1st of 4, ties share one) on what the homeowner put in order, plus Overall in the agent's order, so the agent's pick is 1st. With nothing in order: Price, Warranty, Timeline. Shown in Compare (cards and table) and Review Quote. Declined quotes aren't ranked.
- **Where You Rank (pro):** their own places, how they compare (price near the average or the lowest, warranty, visit day) and what could move them up. Never another vendor's name or price. The average and exact gaps need 3 other quotes; with fewer, only the place and whether the price is within 10% of the lowest. Free shows the price only; Pro shows all of it.
- **Homeowner Interest (pro, every plan):** Not Opened Yet, Just Looking, Interested or Very Interested, with why: opened, wrote, asked to visit, others turned down. Told it's behind: Interested at most. Homeowners are told in Compare that vendors see this.
- **Decline (homeowner):** on the quote card and in Review Quote. Decline it, or say it's behind and leave it open to improve. Both need a reason; a note is optional. The pro sees the reason with a tip on the quote, in Messages and in Notifications. Undo tells them it's open again. Changing a quote that's behind clears that and marks it not reviewed.
- **Choosing someone:** the others hear which of the things that matter most decided it, not who or how much.
- **Projects:** the pro's job (V12 `?job=<id>`) carries over what the homeowner told them, what matters most, what the pro agreed to, the work, warranty and visit notes; the homeowner's project already had its side.

## Summary boxes (December 22, 2026)

Four boxes over each list say what might need doing. Picking one filters the list (kept in `?show=`), with Show All to clear it. The ones waiting on you come first and are highlighted when they aren't zero; a zero can't be picked. A list with nothing in it has no boxes. Worked out in `_list-summary.ts`, drawn by SummaryTiles.

- **Tasks:** Overdue, Due This Week, Waiting on Someone, Done This Month.
- **Quotes:** Ready to Compare, Needs Your OK, Expiring Soon (within 3 days), Waiting on Vendors.
- **Projects:** Needs You, Next Visit, In Progress, Held on Your Card. They replace the All / Upcoming / Active chips on the homeowner's Projects pages. The tenant's list and the Dashboard card keep the chips.

A property's Quotes page has no back arrow before its breadcrumb; its other pages keep theirs.

## Active, Closed or All (December 28, 2026)

The homeowner's Quotes and Projects lists start on what's active. **Show** (Active, Closed, All, each with its count) is the first choice in Filter, not a row of chips over the table (`useClosedView` in `_list-summary.ts`, DataTable `closed`).

- **Closed quotes:** Vendor Chosen, Declined, Cancelled. **Closed projects:** Done, Cancelled. Everything else is active, including a draft and work waiting on you to confirm. There is no "Inactive": Status says why something closed.
- **Nothing hides quietly:** a line under the rows says "5 closed quotes · Show" (then Hide). Closed or All shows as a chip under the tools, with an × back to Active, and counts on the Filter icon.
- **Search** looks through closed ones too while the list is on Active. On Closed it stays with the closed ones.
- Closed ones are faded beside the active ones, not on their own. The choice is kept in `?list=`, so Back from a record returns to it. A picked summary box has only active ones, so Show isn't there; picking a box goes back to Active.
- The landlord's Projects keep their own Recently Closed section, and the tenant's list its Past projects.

## Budget is one plan by when (December 29, 2026)

The page answers three questions: what's coming, when, and am I ready for it (`_budget-plan.ts` works it out, `_budget.tsx` shows it, `_budget-flyout.tsx`, `_budget-dialogs.tsx`).

- **One list, soonest first**, under Next 3 Months, Later in the Next 12 Months, 1 to 5 Years and After. It was separate tables: Bills and Renewals, Coming Replacements, Savings.
- **Nothing is typed twice.** Each row is the real record: Booked (a project), Quote, Bill (a reminder with an amount, a service plan), Task (usual cost from $50), Estimate (an appliance) or My Plan (added with Add to Plan). It opens that record's own flyout.
- **Estimates go straight in and are marked.** The year is when the appliance was put in plus its usual life; the flyout says where the year and the price come from. You can Change Year or Cost, Take It Out, and Put It Back under the list. A quote for the same work takes the estimate's place, so it's never counted twice.
- **Four boxes**: Next 12 Months, Set Aside Each Month, You Can Save, Spent This Year. The first three and the year bars filter the list or open what's behind them.
- **Set Aside Each Month** covers the big things of the next five years in time. You type what you've put away; HouseCue says whether you're on track and never holds the money.
- **A rebate sits on the item it lowers.** You Can Save counts them; the item says by when and offers to move it into time (Move It to March 2027), with Snooze and Ignore. The money back comes off only once the date fits.
- **Spent This Year is a small look back**: finished projects, paid bills, tasks with a cost and My Plan items marked as paid.
- Quotes without a price aren't counted; a line under the list says how many.
- Coming Replacements (C71) is the same plan with only the appliances. The Savings Center (C27) and Rebate Claim (C68) use the same rebates.

## Documents is one list (December 29, 2026)

Every paper for the home is in one list on Documents, wherever it was added (`screens/homeowner/_documents.ts` works it out; page `C24-document-vault.tsx`; list `_documents-table.tsx`; flyout `_document-flyout.tsx`; form `_c24-add-document.tsx`).

- **One copy.** Uploads, email finds, appliance papers, and files on projects and tasks are the same record everywhere. The appliance, room and project tabs show the ones that belong there. Never build a second list: use `useHomeDocs`, `docsOfItem`, `docsOfRoom` and `DocumentsList`. A project's brief, and quotes from pros you didn't choose, stay on the project only.
- **It stays in the property.** Anything opened from a property's Documents keeps that property's side menu, and Back returns to the same document. Opened from the main menu's Documents (every property), it stays under the main menu. Pages made from documents say which with `?from=property` or `?from=all` (`useDocumentsPlace`).
- **Boxes, then the list, newest first:** Needs You, Ending Soon (90 days), Missing, All Documents. Type is in the Filter. Drop a file anywhere on the page to add it.
- **Your agent reads it, you check it once.** Adding a file fills in the name, type, who it's from, date, amount, end date, number and what it's for, each marked "Read from the file". The reading is simulated: `readFile` works from the file's name, and `DEMO_FILE` is the helper menu's sample.
- **Then what follows is offered,** in the flyout: a reminder before it ends (a week for insurance, which also goes in Budget; two weeks for a warranty). A renewal marks the old policy Renewed, and offers to change the reminder to the new price.
- **What it asks** (each with Snooze and Ignore): is this yours, and for what (`REVIEWS`, also on "Is this yours?", C93); did it improve the home or fix it (receipts and invoices of $500 or more). "Not Mine" sets it aside; a line under the list puts it back.
- **Missing** is what your agent looked for and didn't find: a receipt for a logged improvement, papers for a warranty that's still running, and the basics for a new home.
- **Permits (C77) and Improvements (C66) read the same records.** A permit is a document with a number and a status. An improvement is a receipt or invoice marked as one; totals are added up, never typed. One with no receipt says so and adds it.

## Reviews (December 22, 2026)

Every close-out and review asks the same questions, from one list (`src/app/feedback/feedback.ts`; the form is `ReviewForm.tsx`). Only the stars are required.

- **What's asked:** the work (finished, quality, on time, left clean, what stood out), the price (what they thought of it, whether it matched the quote), the response (first reply, wait for the quote, kept informed), whether they'd hire them again, a public review, a private note and photos. The two quote questions are left out when there was no quote.
- **Where:** after Sign Off and Pay on a project's page (then Leave a Review, or See or Edit Your Review; it lists the feedback you gave along the way), Rate your vendor (C21), a landlord's sign-off (C20) and Edit in My Reviews. A tenant confirming a repair is asked about the visit only; those answers aren't kept yet.
- **Where it goes:** My Reviews, the project's History, and the pro's scorecard (`Scorecard.tsx`): What Homeowners Said in the pro's flyout and on their full profile (C15; `_pro-reputation.tsx`), with a mark on each bar for the average pro in that kind of work and their place among them, and What Homeowners Said on the pro's Reviews and performance (V19), which adds Where to Improve (the three lowest, with a tip each) and each review's answers. The stars and review are public; the other answers only show as totals.
- **Totals are samples**, worked out for every pro from their rating and tier (Zephyrline HVAC's are written out). Reviews left this visit are added to that pro's. A pro new to HouseCue has none until their first jobs, and no place is given with fewer than three pros to compare.

## The project page (December 22, 2026)

One page for a project from booked to paid: `screens/homeowner/_project-page.tsx`, with its data in `_project-data.ts`. C18 opens it for `?job=<id>`: a sample job or a saved project with a pro chosen; before that it opens the quote. The old project details page in C18 is gone.

- **Saved projects open it too.** Once a project is past its draft, its list row, the task it came from, Tasks and the Calendar open the project page (`ownerJobHref` in _owner-jobs.ts). One that's still finding pros opens its quote. A draft opens the request form. Submitting the form (after the agent's preloader) opens the quote, under where it was started: a property's Projects, its task, Tasks, the Dashboard or Projects. A saved request's quotes come from the pros the agent asked: the task's trade, else the trade its words point to (`prosForWork` in _finding-pros.ts). Opened from a task it reads Tasks / <task> / PR-####. Sample visit days before today move forward a week at a time.
- **The lists follow the page.** A row in Projects shows what you did on its project this visit (`applyProjectState`): Visit booked with the pro and time once you choose, Done once signed off, Problem reported, Declined.

- **It stays where you opened it.** From a property's Projects tab, or that property's Quotes, the page keeps the property's menu and reads Properties / <address> / Projects (or Quotes) / PR-####. From the main Projects menu it reads Projects / PR-#### (or Projects / Quotes / PR-####); from the Dashboard, Dashboard / PR-####. In the URL this is `from=property|jobs|home` and `via=quotes`. With several properties, the property menu's Quotes row opens that property's Projects page on Quotes (it used to open every property's).
- **The top says where it is and what's next.** Under the title: Stage, Pro, Visit, Price (or Budget, or the lowest quote) and Deadline (a flag, with a pencil to add or change it right there; the quote's deadline carries over to its project). Then a stepper (Booked → Work → Verify → Paid; Planned for upkeep; a quote's is Requested → Quotes In → Vendor Chosen) that spans the page, first step at the left edge and last at the right, then a Next Step card with the one thing to do: Check the Work, Approve and Pay a section, Sign Off and Pay, Leave a Review, or Reopen (Message the Pro is in Actions). On the phone that is the bottom button (unless it only opens the tab you're on).
- **Tabs:** Overview, Plan, Work, Payments, Activity, Conversations and Documents. A cancelled one has no Plan. See Your agent watches the project, below.
  - **Overview:** What It's About (description, where, kind of work, priority, reported, needed by, property, the agent's note, your photos); Your Pro (rating and reviews, tier, what HouseCue checked, phone, email, jobs with you), with See the Quote; The Work (progress and each item's mark); Where Your Money Is; Notes.
  - **Quotes tab (on the quote page, `_compare-quotes.tsx`):** the Quotes card has a card per quote (price, what it's best at, first visit, warranty, rating, things to check, Not reviewed until opened) with Review Quote and Choose, and Sort by. Then the Compare card, up to 4 ticked quotes side by side: What Matters Most to You first, in your order, then price and breakdown, what's included, timing and terms, and the pro. Each column ends with Review Quote and Choose, as on the cards (one over the other on the phone). The pros' names and prices stay under the tabs as you scroll. A row where every quote says the same is one line across ("All 4"); Hide What's the Same leaves the rows that differ. Best marks the strongest on a row unless most tie. Choose can't be used while a background check is running.
  - **Work:** the checklist comes from the chosen quote. The pro marks each item done with a photo; you Verify each one (or Undo it) or Flag it with a note. Sign Off and Pay works once all are verified; Sign Off Anyway works if none are flagged. Something's Wrong freezes payment. Also on this tab: extra charges. The visits are on Plan.
  - **Payments:** price, what's held, what's paid to the pro and the card. Then where the money went, step by step: approved, held, charged, 90% paid less HouseCue's fee (which the pro pays), and the last 10% held 30 days. Then the invoice with its lines and the receipt.
  - **Documents:** photos (From you, Before, During, After); the quotes, brief, change orders, invoice, receipt and warranty; and your own files and links.
  - **Conversations:** the pros' conversations about this project or its quotes (`convosForProject` in messages/store.ts).
  - **Activity:** an activity log, newest first (was History, then Updates). It fills itself in; what's typed in a chat is only in Conversations.
- **Quotes are on their own.** See Quotes and projects are separate, above.

### A vendor who isn't on HouseCue: Tracking Only (December 24, 2026)

HouseCue hasn't checked them, and its guarantees and payment protection don't apply, so the project only keeps track. The cards, the invite and the vendor's fields are in `_project-outside.tsx`. `Project.outside` means Tracking Only now; `payDirect` means you pay them yourself; `joined` means they came in this way and have since joined.

- **The form** (Add Project and Convert to Project) says so before you save, and has Invite Them to HouseCue, ticked to start with. It doesn't point to other HouseCue vendors.
- **You keep** dates, price, notes, files, Add an Update (on Activity) and Edit Vendor.
- **Your agent still** suggests questions to copy and ask yourself, starting with license and insurance (Plan), and looks at photos you add (Work, Check the Work; each can be replaced or removed). It never writes to the vendor or says how it's going.
- **Left out:** health (it reads Tracking Only on the page, the flyout and the list's On Track? column), the three goals, What Matters Most So Far, the stepper, Conversations, the hold, sign-off, disputes and support, and Book Again.
- **Done** is yours to say: Mark the Work Done. There's no HouseCue invoice, receipt or warranty.
- **Payments:** Log a Payment keeps what you paid them yourself (amount, date, how, what for, a receipt) and Payments shows price, paid and left. It's a record only: nothing goes through HouseCue, and it isn't protected. To pay through HouseCue they join first.
- **Rating** opens once you mark the work done, and is private: only you see it, it's marked so in My Reviews, and it never counts on a scorecard (`Review.private`).
- **The invite** gives your first name and the kind of work, never the address, price or notes. It goes by email, or by text when there's no email, and is kept word for word in Activity.
- **Joining:** Invited, then Being Checked, then on HouseCue once they pass the checks and accept this job (`ProjectState.network`). In the prototype the helper menu does it: Vendor Signs Up, then Vendor Passes and Accepts. The full project opens then. Payment protection starts only when you hold the price on your card (`protect`); until then you still pay them directly and can still mark it done. What was paid before isn't covered.

### Snooze and Ignore: anything that needs you (December 28, 2026)

Anything that says it needs you can be put away. The code is in `screens/homeowner/_quiet.ts` (what's quiet) and `_quiet-ui.tsx` (the buttons and Bring Back).

- **Snooze** asks when to remind you: Tomorrow, 3 Days, 1 Week or 1 Month. It comes back that day. **Ignore** is one click. It comes back only when what it asks changes: a new price, another late time, more quotes, the last item verified. Its id holds what it asks (`change:Plane the edge:35`), so a change makes a new one.
- **Neither one answers it.** Right after, it says what stays as it is ("It isn't approved, and nothing extra starts until you answer"), with **Bring Back**. Later it's behind "2 snoozed · Show" on the same card.
- **Where:** the Needs You card in the project and quote flyouts, Needs Your Attention in an appliance's flyout, the Next Step banner and Your Agent's Update on a project (Yours to Do when it's Tracking Only), the Next Step banner on a quote, a property's Lifecycle Notices, and Needs You on the pro's Today. An overdue task uses the task's own Snooze and can't be ignored; turn the task off instead.
- **It stops counting.** Quiet ones leave the Needs You, Ready to Compare, Needs Your OK and Expiring Soon boxes, the menu's Quotes count and the Dashboard's Quotes to Review. With nothing else asking, the chip says Snoozed or Ignored. At Risk and Off Track stay: they're facts, not requests.
- **Kept** on the project or quote (`ProjectState.quiet`, with a line in a project's Activity), or in `hc-item-quiet` for appliances, properties and the pro's Today. The helper menu's Snooze Ends brings back what's snoozed on that project or quote.
- **A tenant's request on the landlord's Awaiting Approval page** can't be ignored: it needs an answer.

### Telling your agent how it did

Give Feedback opens one form everywhere (`_agent-feedback.tsx`): Agent's Read on the Job, What Could Raise the Price, its take on each quote, its advice on a change, and how it's doing on a project. Helpful or Not Quite Right, what was off, what it should know, and what shows it: right under the note, in view without scrolling on a laptop, **Add Files** (photos too), **Add Web Link** and **From HouseCue** (an appliance, room, document, quote, project or task; one named in the note is offered). All of that is optional, only your agent sees it, and Change Feedback opens it filled in.

### Your agent watches the project (December 23, 2026)

What quotes got (the agent's own voice, feedback, questions, both sides seeing the same record), for the work itself. The thinking is in `_project-watch.ts`, its cards in `_project-agent.tsx` and `_project-work.tsx`, the pro's side in `vendor/_pro-live-job.tsx`.

- **Health:** On Track, Needs You, At Risk, Off Track, Not Booked or Done (`healthOf`). It's on the project page and in the Projects list's On Track? column, which can be filtered.
- **Your Agent's Update** leads Overview: how it's going, the three goals (Finish By, Cost or Stay Under, Done Right), what it's doing, what it needs from you with a way there, and what it can't tell. Check In With the Pro (its message opens in the conversation), and Give Feedback. What it needs has Snooze and Ignore (below). A project you handle yourself shows only the goals and Have My Agent Watch It.
- **Goals:** a finish date the pro is told, and a spending limit only you and your agent see. The pro's pages never show the limit.
- **Plan:** the Schedule first (below: The schedule); every step with who and when, and what moved; Get Ready for the Visit; How They Get In (the pro sees it only once they're on the way); questions for the pro and what they agreed to.
- **Work:** the agent looks at each photo and says when it can't tell; Ask for a Photo. How You'll Know It Was Done Right has its checks and your own, and the pro sees them. An extra charge comes with the agent's take, and says so if the agreed work already covers it. Approve it, have the agent ask, or decline. The pro can't finish while one is waiting on you. Something's Wrong asks what would put it right and opens the Fix Plan.
- **Payments** starts with The Price So Far: the price you agreed, each change, the total, room left under your limit, and what could still raise it. Approved changes now count in every total.
- **Activity** keeps each message your agent sends word for word, marked You, Your agent or the pro. When Your Agent Writes: Show Me First (the default) or Send It and Tell Me. It never approves a charge, verifies work or pays.
- **After the work:** the warranty, the last 10%, and Still Working or Something Came Back.
- **The pro's side** (V12 `?job=<id>`, tabs Overview, Plan and Work with Actions at the right; next section): on the way, start, each item done with or without a photo, ask for more, ask for a new time, finish, and Waiting on You for the agent's questions. In the prototype the helper menu does it for the other pros (Pro Is on the Way, Pro Runs Late, Pro Asks for More, and so on). Sample pros answer after a moment.
- **What you do there lasts for the visit** (`hc-project-state` in sessionStorage): approve, decline, choose and book, verify, flag, sign off, report a problem, rate, add pros, answer change orders.

### Sections, payments and feedback (December 29, 2026)

The rules are in `_sections.ts`, the homeowner's cards and pop-ups in `_project-pay.tsx` and `_project-feedback.tsx`, the pro's in `vendor/_pro-sections.tsx`. It's stored on the project's record (`plan.sections`, `plan.proposed`, `paid`, `early`, `card`, `tip`, `payments`, `proFeedback`, `asks`).

- **One payment at the end is the default.** The pro can split the work into 2 to 4 **sections**: each has a name, a share of the price (they add up to 100%) and at least one item of the checklist.
- **Where the pro sets them:** on their quote (choosing it agrees to it), on a job they've won (Work tab, Ask for Their OK: nothing changes until the homeowner agrees on Payments), or on a Job Template (offered with the rest, and the homeowner still agrees). The homeowner can also ask to pay by section. The split can't change once anything has been paid.
- **Paying by section:** when every item in a section is done, the homeowner is asked to check it; once each is verified, Approve and Pay. The last section is paid at sign-off, with any extra work approved. 90% goes to the pro each time; the 10% from every part waits 30 days after the job.
- **Pay the Pro, with one payment:** sign off, or pay early, up to the verified share of the price. Never cash or check for a pro on HouseCue. **Change the Card** moves the hold. **Add a Tip** once it's done: all of it goes to the pro.
- **Give Feedback to the Pro:** from booking until sign-off. Great, Okay or Not Great, quick picks, a note, files. Only the pro sees it (Overview, How They Say It's Going, with one Reply), and it never counts on their score. Not Great also offers Something's Wrong.
- **Ask for Extra Work:** the homeowner asks, the pro gives a price or says they can't, and the homeowner approves. Approved, it joins the checklist and the total. The pro can't finish with one unanswered.
- **Something's Wrong works from the start of the work.** Payment freezes and the work pauses. When the pro says We've Fixed It the homeowner says It's Fixed (work carries on, or sign-off opens) or Still Wrong. Sections already paid stay paid.

### The schedule (December 29, 2026)

A project's visits are at the top of its Plan tab, one list for the homeowner and the pro (`_project-schedule.tsx`; rules in `_visits.ts`, what each side does in `_visit-actions.ts`). There's no calendar tab on a project: the main Calendar has every date.

- **Each visit** has its day and time, what it's for, who's coming, the section of the work it's part of (if there are any) and where it stands: Booked, On the Way, On Site, Done. The deadline is in the same list.
- **More than one visit.** The first is the one the project was booked with; the rest are kept beside it (`visits` in `_project-state.ts`). Coming back to fix a problem is a visit of its own (Return Visit), at no charge.
- **A time changes only when both say yes.** Either side can ask for a visit or a new time (the pro says why). The other says yes, offers another time, or keeps the time it has. Until then the old time stands. The ask goes in Messages, and it's in Needs You with Snooze and Ignore. Take It Back undoes your own ask.
- **The form** offers the next times the homeowner is home, and checks any other time against When You're Home, the deadline, and (for the homeowner only) what else is booked. The pro sees home times only if they went out with the request.
- **The week strip** shows from two visits up, only the weeks with something in them: visit days, ones not agreed yet, the deadline, and a warning on a day outside home times.
- **Your agent** counts the last booked visit as the day the work is finished, so an extra visit past the deadline puts the project At Risk.
- **On the day (pro):** Done for Today ends a visit when there's another to come; the project says Back Later until Start This Visit. Finish the Work drops visits that aren't needed any more.
- **Add to My Calendar** saves a calendar file for one visit (`_ics.ts`).
- **A vendor not on HouseCue** has nobody to ask, so the homeowner's own entries are saved as booked.
- **Left out on purpose:** dragging visits to another day, and planning by the hour.
- **To try it:** Front door sticks has two visits. The helper menu has Pro Asks for Another Visit, Pro Finishes for the Day and Pro Comes Back.

### The plan, visit prep and checklist are shared with the pro (December 28, 2026)

The pro keeps the same three lists from their job page (`vendor/_pro-live-job.tsx`, rules in `vendor/_pro-plan.ts`), and what they change is on the homeowner's project at once. It's stored on the project's own record (`plan` in `_project-state.ts`).

- **The Plan:** the homeowner's plan in the pro's words. The pro adds their own steps, Before the Visit or After the Work, and marks them done. HouseCue's steps (visit, sign off, payment) can't be edited; a new time goes through Ask for a New Time.
- **What They Should Get Ready:** starts as HouseCue's list for that kind of work. The pro can add, reword, reorder and remove until the visit. The homeowner ticks items off, and the pro sees which are done. Take Your Own Photo stays on the homeowner's list whatever the pro does, because it protects them, and the pro doesn't see it.
- **Work Checklist:** what was agreed in the quote is locked. The pro can add items until the work is finished, at no extra charge (the homeowner sees Added by <pro>, no extra charge). Work that costs more goes through Ask for More.
- **Every change writes a line to Activity.** A list the pro changed is a new ask, so a Get Ready the homeowner ignored comes back.
- **Never on the pro's side:** the spending limit, private notes, and how to get in before they're on the way.
- **Job Templates** (pro app, Jobs menu; V11 `?view=templates`, `vendor/_pro-templates.tsx`): the three lists, the visits after the first (what for, and how many days after) and the payment sections under a name. Using one asks the homeowner for its visits, dated from the first. Save as Template on a job makes one or replaces one; Use a Template shows what it would add first, adds only what isn't there, and never removes or changes anything. A template that fits the kind of work is offered once on the Plan tab. Changing a template doesn't change jobs that used it. Nothing about the homeowner is saved. Kept in `hc-pro-templates` for the visit.
- **To try it:** as Current pro, Jobs, then Homeowner Chooses You in the helper menu.
