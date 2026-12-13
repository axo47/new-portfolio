import { MathBackground } from "@/components/portfolio/MathBackground";
import { TopBar } from "@/components/portfolio/TopBar";
import { SectionNav } from "@/components/portfolio/SectionNav";
import { Hero } from "@/components/portfolio/Hero";
import { Intersection } from "@/components/portfolio/Intersection";
import { Education } from "@/components/portfolio/Education";
import { Research } from "@/components/portfolio/Research";
import { Experience } from "@/components/portfolio/Experience";
import { Skills } from "@/components/portfolio/Skills";
import { Awards } from "@/components/portfolio/Awards";
import { ContactBook } from "@/experience/ContactBook";
import { MacIntro } from "@/experience/MacIntro";
import { World } from "@/experience/World";
import { AfterGrid } from "@/experience/AfterGrid";

const Index = () => (
  <main className="relative min-h-screen overflow-x-clip bg-background">
    <MathBackground />
    <a href="#intersection" className="font-mono-math fixed left-3 top-3 z-[70] -translate-y-16 rounded-sm border border-primary bg-background px-3 py-2 text-sm text-primary focus:translate-y-0">Skip to content</a>
    <TopBar />
    <SectionNav />
    <MacIntro />
    <World />
    <AfterGrid><Hero /></AfterGrid>
    <Intersection />
    <Education />
    <Research />
    <Experience />
    <Skills />
    <Awards />
    <ContactBook />
  </main>
);

export default Index;
