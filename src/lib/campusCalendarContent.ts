import type { AdminContentItem } from "@/lib/api";

export type CampusCalendarEventType = "exam" | "holiday" | "event" | "celebration" | "orientation";

export interface CampusCalendarEvent {
  id: string;
  date: string;
  title: string;
  type: CampusCalendarEventType;
  tentative?: boolean;
}

export interface CampusCalendarMonthGroup {
  month: string;
  events: CampusCalendarEvent[];
}

export const defaultCampusCalendarMonths: CampusCalendarMonthGroup[] = [
  {
    month: "February 2026",
    events: [
      { id: "cal-feb-2026-1", date: "09 Feb", title: "Last exam – Class 8th & 9th", type: "exam" },
      { id: "cal-feb-2026-2", date: "13–14 Feb", title: "Teachers Workshop", type: "event" },
      { id: "cal-feb-2026-3", date: "16 Feb", title: "Annual Exam PTM – Class 8th, 9th & 11th", type: "event" },
      { id: "cal-feb-2026-4", date: "18 Feb", title: "New Session – Class 9th & 10th", type: "event" },
      { id: "cal-feb-2026-5", date: "21 Feb", title: "Orientation Class 9th & 10th | UKG Graduation", type: "orientation" },
      { id: "cal-feb-2026-6", date: "28 Feb", title: "Science Day – Exhibition", type: "celebration" },
    ],
  },
  {
    month: "March 2026",
    events: [
      { id: "cal-mar-2026-1", date: "02 Mar", title: "IT Annual Exams – Class 1st to 7th", type: "exam" },
      { id: "cal-mar-2026-2", date: "07 Mar", title: "Annual Exam starts – Class 3rd to 7th", type: "exam" },
      { id: "cal-mar-2026-3", date: "09 Mar", title: "Annual Exam starts – Class 1st & 2nd", type: "exam" },
      { id: "cal-mar-2026-4", date: "12 Mar", title: "Sri Jagadguru Renukacharya Jayanthi", type: "celebration" },
      { id: "cal-mar-2026-5", date: "18 Mar", title: "Annual Exam concludes for all classes", type: "exam" },
      { id: "cal-mar-2026-6", date: "19 Mar", title: "Ugadi", type: "holiday" },
      { id: "cal-mar-2026-7", date: "21 Mar", title: "Ramzan", type: "holiday" },
      { id: "cal-mar-2026-8", date: "27 Mar", title: "Annual Exam PTM / Book Sale – Pre-Primary to Class 2nd", type: "event" },
      { id: "cal-mar-2026-9", date: "28 Mar", title: "Annual Exam PTM / Book Sale – Class 3rd to 7th", type: "event" },
      { id: "cal-mar-2026-10", date: "30 Mar", title: "PT-1 – Class 9th, 10th & 12th", type: "exam" },
      { id: "cal-mar-2026-11", date: "31 Mar", title: "Mahavir Jayanthi", type: "holiday" },
    ],
  },
  {
    month: "April 2026",
    events: [
      { id: "cal-apr-2026-1", date: "01 Apr", title: "School reopens – Class 1st to 8th", type: "event" },
      { id: "cal-apr-2026-2", date: "03 Apr", title: "Good Friday", type: "holiday" },
      { id: "cal-apr-2026-3", date: "10 Apr", title: "Last working day & PTM – Class 9th, 10th & 12th", type: "event" },
      { id: "cal-apr-2026-4", date: "11 Apr", title: "Summer Vacation begins – Pre-Primary to Class X", type: "holiday" },
      { id: "cal-apr-2026-5", date: "14 Apr", title: "Ambedkar Jayanthi", type: "holiday" },
      { id: "cal-apr-2026-6", date: "20 Apr", title: "Basava Jayanthi", type: "holiday" },
      { id: "cal-apr-2026-7", date: "24 Apr", title: "Closing date for Grade 12th", type: "event" },
    ],
  },
  {
    month: "May 2026",
    events: [
      { id: "cal-may-2026-1", date: "01 May", title: "Labour Day", type: "holiday" },
      { id: "cal-may-2026-2", date: "11 May", title: "School reopens – Class 11, 12 & Teachers", type: "event" },
      { id: "cal-may-2026-3", date: "16 May", title: "Orientation – Class 8th, 9th & 10th", type: "orientation" },
      { id: "cal-may-2026-4", date: "18 May", title: "School reopens – Class 8th to 10th", type: "event" },
      { id: "cal-may-2026-5", date: "21 May", title: "Orientation – Class 6th & 7th", type: "orientation" },
      { id: "cal-may-2026-6", date: "23 May", title: "Orientation – Class 1st to 5th", type: "orientation" },
      { id: "cal-may-2026-7", date: "25 May", title: "School reopens – Class 1st to 7th", type: "event" },
      { id: "cal-may-2026-8", date: "28 May", title: "Bakrid", type: "holiday" },
      { id: "cal-may-2026-9", date: "30 May", title: "Orientation – Pre-Primary", type: "orientation" },
    ],
  },
  {
    month: "June 2026",
    events: [
      { id: "cal-jun-2026-1", date: "01 Jun", title: "School reopens – Nursery, LKG, UKG", type: "event" },
      { id: "cal-jun-2026-2", date: "03 Jun", title: "World Bicycle Day", type: "celebration" },
      { id: "cal-jun-2026-3", date: "05 Jun", title: "Environment Day Celebration", type: "celebration" },
      { id: "cal-jun-2026-4", date: "06 Jun", title: "Orientation – Class 11th", type: "orientation" },
      { id: "cal-jun-2026-5", date: "11 Jun", title: "Investiture Ceremony", type: "event" },
      { id: "cal-jun-2026-6", date: "20 Jun", title: "Yoga Day", type: "celebration" },
      { id: "cal-jun-2026-7", date: "26 Jun", title: "Moharam", type: "holiday" },
      { id: "cal-jun-2026-8", date: "27 Jun", title: "Fresher's Day – Class 11th", type: "celebration" },
      { id: "cal-jun-2026-9", date: "29 Jun", title: "PT-1 – Class 1st to 10th", type: "exam" },
    ],
  },
  {
    month: "July 2026",
    events: [
      { id: "cal-jul-2026-1", date: "11 Jul", title: "PTM – Class 1st to 8th", type: "event" },
      { id: "cal-jul-2026-2", date: "26 Jul", title: "Kargil Vijay Diwas", type: "celebration" },
      { id: "cal-jul-2026-3", date: "29 Jul", title: "Guru Purnima", type: "celebration" },
    ],
  },
  {
    month: "August 2026",
    events: [
      { id: "cal-aug-2026-1", date: "01 Aug", title: "Periodic Test-2 – Class 1st to 10th", type: "exam" },
      { id: "cal-aug-2026-2", date: "15 Aug", title: "Independence Day", type: "celebration" },
      { id: "cal-aug-2026-3", date: "21 Aug", title: "Varamahalakshmi", type: "holiday" },
      { id: "cal-aug-2026-4", date: "26 Aug", title: "Eid-Milad", type: "holiday" },
      { id: "cal-aug-2026-5", date: "28–29 Aug", title: "Sports Day", type: "event" },
    ],
  },
  {
    month: "September 2026",
    events: [
      { id: "cal-sep-2026-1", date: "04 Sep", title: "Teacher's Day Celebration", type: "celebration" },
      { id: "cal-sep-2026-2", date: "05 Sep", title: "Teacher's Trip", type: "event" },
      { id: "cal-sep-2026-3", date: "14 Sep", title: "Ganesha Chaturthi", type: "holiday" },
      { id: "cal-sep-2026-4", date: "28 Sep", title: "IT Mid-Term Exam – Class 1st to 10th", type: "exam" },
    ],
  },
  {
    month: "October 2026",
    events: [
      { id: "cal-oct-2026-1", date: "01 Oct", title: "Mid-Term Test / Pre-Board", type: "exam" },
      { id: "cal-oct-2026-2", date: "02 Oct", title: "Gandhi Jayanthi", type: "holiday" },
      { id: "cal-oct-2026-3", date: "12 Oct", title: "Mid-Term Last Exam", type: "exam" },
      { id: "cal-oct-2026-4", date: "13 Oct", title: "Dussehra Celebration for Teachers", type: "celebration" },
      { id: "cal-oct-2026-5", date: "14–15 Oct", title: "Workshop", type: "event" },
      { id: "cal-oct-2026-6", date: "20 Oct", title: "Ayudha Pooje", type: "holiday" },
      { id: "cal-oct-2026-7", date: "21 Oct", title: "Vijayadashami", type: "holiday" },
      { id: "cal-oct-2026-8", date: "22 Oct", title: "School Re-opens", type: "event" },
      { id: "cal-oct-2026-9", date: "26 Oct", title: "Valmiki Jayanthi", type: "holiday" },
      { id: "cal-oct-2026-10", date: "31 Oct", title: "PTM – Class Nursery to 10th", type: "event" },
    ],
  },
  {
    month: "November 2026",
    events: [
      { id: "cal-nov-2026-1", date: "01 Nov", title: "Kannada Rajyothsava", type: "celebration" },
      { id: "cal-nov-2026-2", date: "06 Nov", title: "Kannada Rajyothsava Celebration in School", type: "celebration" },
      { id: "cal-nov-2026-3", date: "09 Nov", title: "Amavasye", type: "holiday" },
      { id: "cal-nov-2026-4", date: "10 Nov", title: "Balipadyami", type: "holiday" },
      { id: "cal-nov-2026-5", date: "13 Nov", title: "Children's Day Celebration", type: "celebration" },
      { id: "cal-nov-2026-6", date: "27 Nov", title: "Kanakadasa Jayanthi", type: "holiday" },
      { id: "cal-nov-2026-7", date: "28 Nov", title: "Annual Day – Pre-Primary & Primary", type: "event" },
      { id: "cal-nov-2026-8", date: "29 Nov", title: "Annual Day – Secondary", type: "event" },
    ],
  },
  {
    month: "December 2026",
    events: [
      { id: "cal-dec-2026-1", date: "11–14 Dec", title: "Class 1st – 9th Trip", type: "event", tentative: true },
      { id: "cal-dec-2026-2", date: "19–22 Dec", title: "Class 10th Trip", type: "event", tentative: true },
      { id: "cal-dec-2026-3", date: "23 Dec", title: "Christmas Celebration", type: "celebration" },
      { id: "cal-dec-2026-4", date: "24 Dec", title: "Christmas Vacation", type: "holiday" },
    ],
  },
  {
    month: "January 2027",
    events: [
      { id: "cal-jan-2027-1", date: "04 Jan", title: "School reopens – Pre-Primary to Class 10", type: "event" },
      { id: "cal-jan-2027-2", date: "06 Jan", title: "PT-3 – Class 1st to 7th / Pre-Finals – Class 8th", type: "exam" },
      { id: "cal-jan-2027-3", date: "13 Jan", title: "PT-3 Concludes", type: "exam" },
      { id: "cal-jan-2027-4", date: "14 Jan", title: "Sankranthi", type: "holiday" },
      { id: "cal-jan-2027-5", date: "18 Jan", title: "Pre-Finals Conclude – Class 8th", type: "exam" },
      { id: "cal-jan-2027-6", date: "23 Jan", title: "Class X Farewell", type: "celebration" },
      { id: "cal-jan-2027-7", date: "26 Jan", title: "Republic Day Celebration", type: "celebration" },
    ],
  },
  {
    month: "February 2027",
    events: [
      { id: "cal-feb-2027-1", date: "01 Feb", title: "Final Exam – Class 8th, 9th & 11th", type: "exam" },
      { id: "cal-feb-2027-2", date: "12 Feb", title: "Final Exam Concludes – Class 8th, 9th & 11th", type: "exam" },
      { id: "cal-feb-2027-3", date: "20 Feb", title: "PTM – Class 8th, 9th & 10th", type: "event" },
      { id: "cal-feb-2027-4", date: "22 Feb", title: "New Session – Class 9th & 10th", type: "event" },
      { id: "cal-feb-2027-5", date: "27 Feb", title: "Science Exhibition", type: "celebration" },
    ],
  },
  {
    month: "March 2027",
    events: [
      { id: "cal-mar-2027-1", date: "06 Mar", title: "Shivarathri", type: "holiday" },
      { id: "cal-mar-2027-2", date: "10 Mar", title: "Ramzan", type: "holiday" },
      { id: "cal-mar-2027-3", date: "12 Mar", title: "Sri Jagadguru Renukacharya Jayanthi", type: "celebration" },
      { id: "cal-mar-2027-4", date: "15 Mar", title: "Annual Exam – Class 3rd to 7th", type: "exam" },
      { id: "cal-mar-2027-5", date: "17 Mar", title: "Annual Exam – Class 1st & 2nd", type: "exam" },
      { id: "cal-mar-2027-6", date: "26 Mar", title: "Good Friday", type: "holiday" },
      { id: "cal-mar-2027-7", date: "30 Mar", title: "PTM / Book Sales – Pre-Primary to Class 2nd", type: "event" },
      { id: "cal-mar-2027-8", date: "31 Mar", title: "PTM / Book Sales – Class 3rd to 7th", type: "event" },
    ],
  },
];

export const campusCalendarMonthOrder = defaultCampusCalendarMonths.map((group) => group.month);

let orderCounter = 1;
export const initialCampusCalendarContent: AdminContentItem[] = defaultCampusCalendarMonths.flatMap((group) =>
  group.events.map((ev) => ({
    id: ev.id,
    type: "campus_calendar",
    title: ev.title,
    subtitle: ev.date,
    body: ev.type,
    image_url: "",
    category: group.month,
    published_at: "2026-02-01T00:00:00Z",
    is_visible: true,
    display_order: orderCounter++,
    fields: {
      month: group.month,
      date: ev.date,
      eventType: ev.type,
      tentative: Boolean(ev.tentative),
    },
    created_at: "2026-02-01T00:00:00Z",
    updated_at: "2026-02-01T00:00:00Z",
  }))
);

export function groupCampusCalendarItems(items: AdminContentItem[]): CampusCalendarMonthGroup[] {
  const map = new Map<string, CampusCalendarEvent[]>();

  items.forEach((item) => {
    if (!item.is_visible || item.fields?.deleted === true) return;
    const month = String(item.fields?.month || item.category || "General").trim() || "General";
    const date = String(item.fields?.date || item.subtitle || "").trim() || "TBA";
    const rawType = String(item.fields?.eventType || item.body || "event").toLowerCase();
    const type: CampusCalendarEventType =
      rawType === "exam" || rawType === "holiday" || rawType === "celebration" || rawType === "orientation"
        ? rawType
        : "event";
    const tentative = Boolean(item.fields?.tentative);

    const list = map.get(month) || [];
    list.push({
      id: item.id,
      date,
      title: item.title,
      type,
      tentative,
    });
    map.set(month, list);
  });

  const knownSet = new Set(campusCalendarMonthOrder);
  const orderedMonths = [
    ...campusCalendarMonthOrder.filter((m) => map.has(m)),
    ...Array.from(map.keys()).filter((m) => !knownSet.has(m)),
  ];

  return orderedMonths.map((month) => ({
    month,
    events: map.get(month) || [],
  }));
}
