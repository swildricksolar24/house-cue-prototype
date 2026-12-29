const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** A calendar file with one thing in it, all day or at its hours, for your phone, Google or Outlook calendar */
export function downloadIcs(e: { id: string; title: string; /** YYYY-MM-DD */ day: string; from?: number; to?: number; note?: string }) {
  const day = e.day.replace(/-/g, '');
  const at = (h: number) => `${day}T${String(Math.floor(h)).padStart(2, '0')}${h % 1 ? '30' : '00'}00`;
  const text = (s: string) => s.replace(/([,;\\])/g, '\\$1');
  const time = e.from === undefined ? [`DTSTART;VALUE=DATE:${day}`] : [`DTSTART:${at(e.from)}`, `DTEND:${at(e.to ?? e.from + 1)}`];
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//HouseCue//Prototype//EN', 'BEGIN:VEVENT', `UID:${e.id}@housecue.example`, ...time, `SUMMARY:${text(e.title)}`, ...(e.note ? [`DESCRIPTION:${text(e.note)}`] : []), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = `${slug(e.title) || 'reminder'}.ics`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
