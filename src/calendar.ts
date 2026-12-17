export function calendar(id: string, time: string, place: string) {
  const stamp = (v: number) =>
    new Date(v)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z/, "Z");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Tauschrausch//DE",
    "BEGIN:VEVENT",
    "UID:" + id + "@tauschrausch",
    "DTSTAMP:" + stamp(Date.now()),
    "DTSTART:" + stamp(Date.parse(time)),
    "DTEND:" + stamp(Date.parse(time) + 1800000),
    "SUMMARY:Tauschrausch – Übergabe",
    "LOCATION:" + place.replace(/[\r\n]/g, " ").replace(/[,;\\]/g, "\\$&"),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ];
  const a = document.createElement("a");
  a.download = "Uebergabe.ics";
  a.href = URL.createObjectURL(
    new Blob([lines.join("\r\n")], { type: "text/calendar" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
