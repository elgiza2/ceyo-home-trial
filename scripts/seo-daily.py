#!/usr/bin/env python3
"""Ceyo daily SEO system: appends up to 100 quality-gated guide pages/day.
Deterministic queue from trend keywords (Dec 2026 data): agentic ai / ai agents
(head), personal ai assistant + ai powered research assistant (low difficulty),
autonomous ai agents (+770%) + ai agents for business (+210%) (growth).
Rules: no token numbers, no trial claims, prices only $20/$60/$120, free no card.
Idempotent per date: re-running same day adds nothing once 100 exist for that date.
"""
import json, os, re, sys, datetime, pathlib
ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT/"src/components/guides/pages.json"
PER_DAY = 100
# use-case: slug, label, job, inputs, outputs, pitfall
UC = [
("market-research","market research","scan competitors, prices and customer language","your niche, rivals and questions","a sourced brief with gaps and next moves","stale pages dressed as fresh facts"),
("competitor-analysis","competitor analysis","track rival offers, pages and positioning","rival names and your offer","a comparison table with exploitable gaps","comparing slogans instead of real offers"),
("lead-generation","lead generation","find, qualify and enrich prospects","your ideal customer profile","a scored lead list with reasons","volume without qualification"),
("sales-outreach","sales outreach","research accounts and draft personal outreach","target accounts and your pitch","ready-to-send sequences with hooks","generic blasts that burn domains"),
("customer-support","customer support","answer repeat questions and draft replies","your help docs and tone","approved reply drafts and escalations","confident answers with no source"),
("content-marketing","content marketing","plan, research and draft content that ranks","topics, audience and brand voice","briefs, drafts and internal-link plans","thin posts written for keywords only"),
("seo-audits","SEO audits","crawl pages and find ranking blockers","your domain and target keywords","a prioritised fix list with evidence","long reports nobody implements"),
("social-media","social media","turn one idea into a week of posts","your niche and best posts","platform-ready posts and hooks","the same caption everywhere"),
("email-marketing","email marketing","write sequences people actually open","your offer and list segments","subject lines, emails and follow-ups","sending without a clear next step"),
("ecommerce-operations","ecommerce operations","watch listings, prices and reviews","your store and rival stores","price alerts and listing fixes","changing prices on gut feeling"),
("product-research","product research","validate demand before you build","your idea and target buyer","evidence for or against, with sources","asking friends instead of the market"),
("coding-assistance","coding assistance","write, debug and explain code","your repo or error message","working code with tests and notes","code that runs once and breaks later"),
("website-building","website building","draft pages, copy and structure","your offer and references","a publishable site draft","pretty pages with no conversion path"),
("data-analysis","data analysis","clean spreadsheets and find the story","your CSV or sheet","charts, summaries and anomalies","averages hiding the real pattern"),
("meeting-preparation","meeting preparation","brief you before every call","names, company and agenda","a one-page brief with questions","walking in without context"),
("meeting-notes","meeting notes","turn calls into decisions and tasks","transcript or recording notes","decisions, owners and deadlines","notes nobody reads again"),
("inbox-management","inbox management","triage mail and draft replies","your inbox rules and tone","sorted mail with draft answers","auto-sending without approval"),
("calendar-planning","calendar planning","protect focus time and prep your day","your calendar and priorities","a realistic day plan","a packed calendar with no buffers"),
("travel-planning","travel planning","compare routes, stays and costs","dates, budget and preferences","an itinerary with trade-offs","cheap fares with brutal layovers"),
("study-help","study help","explain, quiz and summarise material","your syllabus or notes","practice questions with feedback","answers with no understanding"),
("language-learning","language learning","practise conversation and vocabulary","your level and goals","daily drills and corrections","grammar drills with no speaking"),
("job-search","job search","find roles and tailor applications","your CV and target roles","matched roles and tailored drafts","spraying the same CV everywhere"),
("freelance-business","freelance business","find clients and manage proposals","your skills and rates","proposals, follow-ups and invoices prep","underpricing to win bad clients"),
("agency-operations","agency operations","run client research and reporting","client goals and channels","weekly reports and next actions","reports full of vanity metrics"),
("real-estate","real estate","research areas, listings and leads","area, budget and criteria","shortlists with price evidence","listings without local context"),
("legal-research","legal research","summarise documents and find clauses","your contracts or questions","plain-language summaries to review","treating summaries as legal advice"),
("finance-tracking","finance tracking","watch spending and summarise statements","your exports and categories","a clear monthly picture","charts with no decisions attached"),
("bookkeeping-prep","bookkeeping preparation","sort receipts and prep records","receipts and bank exports","tidy records for your accountant","missing receipts at tax time"),
("hr-recruiting","HR and recruiting","screen CVs and draft outreach","the role and must-haves","a shortlist with reasons","keyword matching over real fit"),
("onboarding","employee onboarding","build checklists and answer new-hire questions","your processes and docs","a first-week plan that runs itself","tribal knowledge trapped in heads"),
("project-management","project management","track tasks, risks and follow-ups","your project and deadlines","a living status with blockers","status meetings replacing progress"),
("product-management","product management","synthesise feedback and specs","user feedback and metrics","prioritised specs with evidence","building the loudest request"),
("ux-research","UX research","analyse feedback and test flows","reviews, tickets and recordings","themes with quotes and fixes","opinions without user evidence"),
("brand-monitoring","brand monitoring","watch mentions, reviews and rivals","your brand and keywords","alerts with sentiment and links","finding out about crises late"),
("pr-outreach","PR outreach","find journalists and pitch stories","your story and proof","a targeted pitch list","mass pitches nobody opens"),
("podcast-production","podcast production","research guests and draft show notes","your topic and guest list","briefs, questions and notes","episodes with no distribution plan"),
("video-content","video content","script, research and repurpose video","your topic and channel","scripts, hooks and clips plan","filming before the hook is clear"),
("course-creation","course creation","outline lessons and draft material","your expertise and audience","a curriculum with exercises","recording before validating demand"),
("newsletter-writing","newsletter writing","research and draft each issue","your niche and past issues","a ready draft with sources","issues that read like link dumps"),
("grant-research","grant and funding research","find programmes you qualify for","your company profile","matched grants with deadlines","missing deadlines by a week"),
("startup-validation","startup validation","test ideas against real demand","your idea and market","a go/no-go brief with evidence","building first, asking later"),
("pricing-research","pricing research","compare rival pricing and packaging","your offer and rivals","a pricing page teardown","copying prices without positioning"),
("review-management","review management","monitor and reply to reviews","your listings and tone","draft replies and issue themes","ignoring negative reviews"),
("local-business-marketing","local business marketing","win nearby searches and calls","your area and services","local pages and review plan","a website invisible on maps"),
("restaurant-operations","restaurant operations","watch reviews, menus and rivals","your menu and area","weekly fixes and promo ideas","discounting instead of differentiating"),
("fitness-coaching","fitness coaching","plan sessions and track progress","client goals and constraints","weekly plans with check-ins","generic plans clients abandon"),
("health-research","health information research","summarise studies in plain language","your question","sourced summaries to discuss with a doctor","treating summaries as medical advice"),
("personal-finance","personal finance","budget, compare and plan goals","income, bills and goals","a simple plan you can follow","budgets too strict to survive"),
("home-organisation","home organisation","plan routines, lists and reminders","your household and schedule","routines that run on time","systems too complex to maintain"),
("event-planning","event planning","compare venues, vendors and costs","date, guests and budget","a plan with quotes and risks","booking before comparing total cost"),
]
AUD = ["founders","small businesses","freelancers","agencies","creators","marketers","developers","students","consultants","ecommerce sellers","real estate agents","coaches","solo operators","remote teams","startups","local businesses","authors","podcasters","sales teams","support teams"]
# intent: slug prefix, title template, angle, score (trend weight)
INTENTS = [
("ai-agent-trends-for","AI Agent Trends for {uc} in 2026: What Is Changing","trend agentic ai",99),
("agentic-ai-trends-for","Agentic AI Trends in {uc}: What Teams Are Doing Now","trend +770%",98),
("best-ai-agent-for","Best AI Agent for {uc} in 2026: What Actually Works","buyer comparison",95),
("free-ai-agent-for","Free AI Agent for {uc}: Start Without a Card","free intent",92),
("personal-ai-assistant-for","Personal AI Assistant for {uc}: A Practical Guide","low difficulty 12",90),
("autonomous-ai-agent-for","Autonomous AI Agent for {uc}: Set It Up Once, Let It Run","growth +770%",88),
("ai-agents-for","AI Agents for {uc}: Examples, Workflows and Costs","head term",86),
("how-to-automate","How to Automate {uc} with AI Agents (Step by Step)","how-to",84),
("ai-research-assistant-for","AI Research Assistant for {uc}: Faster, Sourced Answers","18.1k searches",82),
("agentic-ai-for","Agentic AI for {uc}: Beyond Chatbots","110k head term",80),
("ai-workflow-for","AI Workflow for {uc}: The Exact Steps to Copy","workflow +31%",78),
("ai-agent-examples","AI Agent Examples for {uc} You Can Copy Today","examples",76),
]
def slugify(s): return re.sub(r"[^a-z0-9]+","-",s.lower()).strip("-")
ACR={"seo":"SEO","ux":"UX","hr":"HR","pr":"PR","ai":"AI","crm":"CRM"}
def titlecase(s):
    return " ".join(ACR.get(w.lower(), w if w.isupper() else w.capitalize()) if w.lower()!="and" else "and" for w in s.split())
def desc(title,job):
    head=title.split(":")[0]
    d=f"{head}: how Ceyo bots {job}, what to give them and what you get back. Free to start, no card."
    if len(d)>155: d=f"{head}: how Ceyo bots {job}. Free to start, no card."
    if len(d)>155: d=d[:150].rsplit(" ",1)[0].rstrip(",:;")+"."
    return d
def page(intent, uc, aud, date):
    ip, tt, angle, score = intent; us, ul, job, inp, out, pit = uc
    slug = f"{ip}-{us}" + (f"-for-{slugify(aud)}" if aud else "")
    title = tt.format(uc=titlecase(ul)) + (f" for {titlecase(aud)}" if aud else "")
    kw = title.split(":")[0].lower()
    return {"slug":slug,"title":title,"keyword":kw,"intent":angle,"useCase":ul,"audience":aud,
      "job":job,"inputs":inp,"outputs":out,"pitfall":pit,"score":score-(0 if aud else -5),"date":date,
      "desc":desc(title,job)}
def main():
    # FROZEN (22 Dec 2026 red-team audit): live serves 300+ guides, this repo
    # has 100, and scaled templated guides are a quality risk. Generation is
    # opt-in only until live<->repo sitemaps are synced and a keep/merge/delete
    # pass is done (docs/seo/guides-sync-and-search-console.md). The scheduled
    # workflow no longer runs this; a deliberate manual run must set the env.
    if os.environ.get("SEO_GUIDES_GENERATE") != "1":
        print("seo-daily: generation frozen (set SEO_GUIDES_GENERATE=1 to run deliberately); no pages added")
        return
    date = sys.argv[1] if len(sys.argv)>1 else datetime.date.today().isoformat()
    pages = json.loads(DATA.read_text()) if DATA.exists() else []
    have = {p["slug"] for p in pages}; today = sum(1 for p in pages if p["date"]==date)
    need = max(0, PER_DAY-today)
    cands=[]
    for intent in INTENTS:
        for uc in UC:
            for aud in [None]+AUD:
                p=page(intent,uc,aud,date)
                if p["slug"] not in have: cands.append(p)
    # spread: round-robin by intent so a day is not 100 near-duplicates
    cands.sort(key=lambda p:(-p["score"],p["slug"]))
    picked=[]; seen_uc={}
    for p in cands:
        if len(picked)>=need: break
        if seen_uc.get(p["useCase"],0)>=4: continue
        picked.append(p); seen_uc[p["useCase"]]=seen_uc.get(p["useCase"],0)+1
    for p in cands:  # top up if spread filter starved the batch
        if len(picked)>=need: break
        if p not in picked: picked.append(p)
    banned=["token","3-day","3 day trial","free trial"]
    for p in picked:
        blob=json.dumps(p).lower()
        assert not any(b in blob for b in banned), p["slug"]
        assert len(p["desc"])<=155 and p["desc"].endswith(".") and len(p["title"])<=110
        assert not any(f" {w} " in f" {p['title']} " for w in ("Seo","Ux","Hr","Pr"))
    pages += picked
    DATA.write_text(json.dumps(pages,indent=1)+"\n")
    print(f"added {len(picked)} pages for {date}; total {len(pages)}; queue left {len(cands)-len(picked)}")
if __name__=="__main__": main()
