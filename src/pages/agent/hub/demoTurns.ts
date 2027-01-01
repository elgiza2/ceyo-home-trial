// Demo chat seed turns, shared by HubChat (demo mode) and the homepage
// long-press peek mini-chat so both show exactly the same demo data.
export function buildDemoTurns(ar: boolean, group: any, agents: any[]): any[] {
  const now = new Date().toISOString();
const demoAgent = (id: string, memberIndex: number, text: string) =>
  group
    ? { id, type: "agent", text: `[[speaker: ${agents.find((a) => a.id === group.memberIds[memberIndex])?.name}]] @${agents.find((a) => a.id === group.memberIds[0])?.name} ${text}`, steps: [], cards: [] }
    : { id, type: "agent", text, steps: [], cards: [] };
return ar
  ? [
      { id: "d1", type: "user", text: "عايزكم تجهزوا خطة الأسبوع", images: [], at: now },
      demoAgent("d2", 0, "تمام، هقسمها لثلاث خطوات: مراجعة الأسبوع اللي فات، أولويات النهاردة، وبعدين توزيع الباقي على الأيام."),
      { id: "d3", type: "user", text: "ابدأوا بالأولويات، وسيبوا التفاصيل لبعدين", images: [], at: now },
      demoAgent("d4", 1, "جهزت مسودة المراجعة، وهبعتها أول ما نثبت الأولويات."),
      demoAgent("d5", 0, "أولوية النهاردة: إنهاء عرض العميل. وبكرة: مراجعة الأسعار والخطة الجاية."),
      { id: "d6", type: "user", text: "ضيفوا مراجعة الأسعار يوم الجمعة", images: [], at: now },
      demoAgent("d7", 1, "اتضافت — الجمعة 4 بعد الظهر، وجهزت نقاط النقاش."),
      { id: "d8", type: "user", text: "ممتاز، ابعتوا الملخص بالليل", images: [], at: now },
      demoAgent("d9", 0, "تمام — الملخص الساعة 9 بالليل مع مهام الاثنين الجاي."),
    ]
  : [
      { id: "d1", type: "user", text: "Plan this week for me", images: [], at: now },
      demoAgent("d2", 0, "Sure — three steps: review last week, set today's priorities, then spread the rest across the week."),
      { id: "d3", type: "user", text: "Start with the priorities, details later", images: [], at: now },
      demoAgent("d4", 1, "Draft review is ready, I'll send it once we lock the priorities."),
      demoAgent("d5", 0, "Today's priority: finish the client proposal. Tomorrow: pricing review and next week's plan."),
      { id: "d6", type: "user", text: "Add the pricing review on Friday", images: [], at: now },
      demoAgent("d7", 1, "Added — Friday 4pm, and the talking points are ready."),
      { id: "d8", type: "user", text: "Perfect, send the summary tonight", images: [], at: now },
      demoAgent("d9", 0, "Will do — summary at 9pm with Monday's tasks."),
    ];
}
