import { useEffect, useState } from "react";
import Layout from "@/components/Layout";
import PageHero from "@/components/PageHero";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Calendar,
  CalendarDays,
  BookOpen,
  ClipboardList,
  Trophy,
  Sparkles,
  Download,
  Eye,
  GraduationCap,
  PartyPopper,
  Flag,
} from "lucide-react";
import { getPublicContent } from "@/lib/api";
import {
  defaultCampusCalendarMonths,
  groupCampusCalendarItems,
  type CampusCalendarEventType as EventType,
  type CampusCalendarMonthGroup as MonthGroup,
} from "@/lib/campusCalendarContent";

const highlights = [
  { icon: CalendarDays, title: "Academic Year Overview", desc: "A clearly structured 2026–27 session with defined terms, holidays, and assessment windows." },
  { icon: BookOpen, title: "Term Structure", desc: "Balanced instructional days across periodic tests, mid-terms, pre-finals, and final examinations." },
  { icon: ClipboardList, title: "Examination Schedule", desc: "PT-1, PT-2, PT-3, mid-terms, pre-boards, and annual exams planned across the year." },
  { icon: Sparkles, title: "Co-Curricular Activities", desc: "Workshops, orientations, sports days, science exhibitions and cultural celebrations." },
  { icon: Trophy, title: "Signature School Events", desc: "Annual Day, Investiture, Sports Day, Farewell, Science Exhibition and Founder Jayanthi." },
];

const typeStyles: Record<EventType, { badge: string; icon: React.ComponentType<{ className?: string }>; label: string }> = {
  exam: { badge: "bg-saffron-orange/15 text-saffron-orange border-saffron-orange/30", icon: ClipboardList, label: "Exam" },
  holiday: { badge: "bg-logo-maroon/10 text-logo-maroon border-logo-maroon/30", icon: Flag, label: "Holiday" },
  event: { badge: "bg-indian-green/10 text-indian-green border-indian-green/30", icon: Calendar, label: "Event" },
  celebration: { badge: "bg-golden-yellow/20 text-school-brown border-golden-yellow/40", icon: PartyPopper, label: "Celebration" },
  orientation: { badge: "bg-logo-navy/10 text-logo-navy border-logo-navy/30", icon: GraduationCap, label: "Orientation" },
};

const CalendarEvents = () => {
  const [calendar, setCalendar] = useState<MonthGroup[]>(defaultCampusCalendarMonths);

  useEffect(() => {
    getPublicContent("campus_calendar", 500)
      .then((result) => {
        if (result?.items?.length) {
          const grouped = groupCampusCalendarItems(result.items);
          if (grouped.length > 0) setCalendar(grouped);
        }
      })
      .catch(() => {
        // keep defaultCampusCalendarMonths on error
      });
  }, []);
  return (
    <Layout>
      <PageHero
        title="Academic Calendar"
        breadcrumbs={[
          { label: "Academics", path: "/academics" },
          { label: "Calendar" },
        ]}
      />

      {/* Introduction */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 max-w-4xl text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-black mb-4">A Year of Learning & Celebration</h2>
          <div className="mx-auto h-1 w-20 bg-indian-green rounded-full mb-6" />
          <p className="text-lg text-foreground/80 leading-relaxed">
            Calendar of Events for the academic session <span className="font-semibold text-indian-green">2026–27</span>.
            A clear roadmap of teaching days, assessments, holidays, and signature events to help students,
            parents, and staff plan and participate fully in school life.
          </p>
        </div>
      </section>

      {/* Highlights grid */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4 max-w-6xl">
          <h2 className="text-3xl md:text-4xl font-bold text-black text-center mb-3">Calendar Highlights</h2>
          <div className="mx-auto h-1 w-20 bg-indian-green rounded-full mb-12" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {highlights.map((it, i) => (
              <Card key={i} className="border-indian-green/20 hover:shadow-lg hover:-translate-y-1 transition-all">
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-xl bg-indian-green flex items-center justify-center mb-4">
                    <it.icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-lg font-bold text-black mb-2">{it.title}</h3>
                  <p className="text-sm text-foreground/75 leading-relaxed">{it.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Annual Highlights – Month-wise Accordion Timeline */}
      <section className="py-16 bg-background">
        <div className="container mx-auto px-4 max-w-5xl">
          <h2 className="text-3xl md:text-4xl font-bold text-black text-center mb-3">Annual Highlights</h2>
          <div className="mx-auto h-1 w-20 bg-indian-green rounded-full mb-6" />
          <p className="text-center text-foreground/70 mb-10 max-w-2xl mx-auto">
            Month-wise breakdown of all important events, examinations, holidays and celebrations for 2026–27.
          </p>

          {/* Legend */}
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {(Object.keys(typeStyles) as EventType[]).map((k) => {
              const s = typeStyles[k];
              const Icon = s.icon;
              return (
                <span key={k} className={`inline-flex items-center gap-1.5 text-xs px-3 py-1 rounded-full border ${s.badge}`}>
                  <Icon className="h-3.5 w-3.5" />
                  {s.label}
                </span>
              );
            })}
          </div>

          <Accordion type="multiple" defaultValue={[calendar[0].month]} className="space-y-4">
            {calendar.map((group) => (
              <AccordionItem
                key={group.month}
                value={group.month}
                className="border border-indian-green/20 rounded-xl bg-card overflow-hidden data-[state=open]:shadow-lg transition-shadow"
              >
                <AccordionTrigger className="px-5 py-4 hover:no-underline hover:bg-indian-green/5">
                  <div className="flex items-center gap-4 text-left">
                    <div className="w-12 h-12 rounded-xl bg-indian-green/10 text-indian-green flex items-center justify-center flex-shrink-0">
                      <CalendarDays className="h-6 w-6" />
                    </div>
                    <div>
                      <h3 className="text-lg md:text-xl font-bold text-black">{group.month}</h3>
                      <p className="text-xs md:text-sm text-foreground/60">{group.events.length} event{group.events.length !== 1 ? "s" : ""}</p>
                    </div>
                  </div>
                </AccordionTrigger>
                <AccordionContent className="px-5 pb-5">
                  <div className="relative pl-6 md:pl-8 border-l-2 border-indian-green/20 space-y-4">
                    {group.events.map((ev, i) => {
                      const style = typeStyles[ev.type];
                      const Icon = style.icon;
                      return (
                        <div key={i} className="relative">
                          <span className="absolute -left-[29px] md:-left-[37px] top-1.5 w-4 h-4 rounded-full bg-indian-green ring-4 ring-background" />
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 bg-muted/30 hover:bg-muted/60 transition-colors rounded-lg px-4 py-3">
                            <div className="flex items-start gap-3">
                              <div className="w-9 h-9 rounded-lg bg-background flex items-center justify-center flex-shrink-0 border border-border">
                                <Icon className="h-4.5 w-4.5 text-indian-green" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <p className="font-semibold text-black leading-tight">{ev.title}</p>
                                  {ev.tentative && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                                      Tentative
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-foreground/60 mt-0.5">{ev.date}</p>
                              </div>
                            </div>
                            <span className={`self-start sm:self-center text-xs px-2.5 py-1 rounded-full border ${style.badge} whitespace-nowrap`}>
                              {style.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </section>

      {/* Download */}
      <section className="py-16 bg-muted/30">
        <div className="container mx-auto px-4 max-w-3xl">
          <Card className="border-indian-green/20 bg-indian-green/5">
            <CardContent className="p-10 text-center">
              <div className="w-16 h-16 rounded-2xl bg-indian-green flex items-center justify-center mx-auto mb-6">
                <Download className="h-8 w-8 text-white" />
              </div>
              <h2 className="text-2xl md:text-3xl font-bold text-black mb-3">Academic Calendar Download</h2>
              <p className="text-foreground/75 mb-6">
                Access the complete Calendar of Events 2026–27 with all important dates, events and assessments.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild className="bg-indian-green hover:bg-indian-green/90 text-white">
                  <a href="/COE-2026.pdf" download="COE-2026.pdf">
                    <Download className="h-4 w-4 mr-2" /> Download PDF
                  </a>
                </Button>
                <Button asChild variant="outline" className="border-indian-green text-indian-green hover:bg-indian-green hover:text-white">
                  <a href="/COE-2026.pdf" target="_blank" rel="noopener noreferrer">
                    <Eye className="h-4 w-4 mr-2" /> View PDF
                  </a>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </Layout>
  );
};

export default CalendarEvents;
