import { Component, OnInit, OnDestroy, AfterViewInit, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, NavigationEnd } from '@angular/router';
import { filter, Subscription } from 'rxjs';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule, RouterOutlet],
  templateUrl: './main-layout.component.html',
})
export class MainLayoutComponent implements OnInit, AfterViewInit, OnDestroy {
  currentTime = '';
  darkMode = false;
  soundEnabled = true;
  activeSection = 'home';
  mobileMenuOpen = false;

  private timerId?: ReturnType<typeof setInterval>;
  private routerSub?: Subscription;
  private readonly sectionIds = ['home', 'about', 'skills', 'certifications', 'projects', 'contact'];

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.updateClock();
    this.timerId = setInterval(() => this.updateClock(), 1000);

    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => {
        setTimeout(() => this.updateActiveSection(), 80);
      });
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.updateActiveSection(), 80);
  }

  ngOnDestroy(): void {
  if (this.timerId) clearInterval(this.timerId);
  if (this.routerSub) this.routerSub.unsubscribe();
  document.body.style.overflow = '';
}

  @HostListener('window:scroll')
  onWindowScroll(): void {
    this.updateActiveSection();
  }

  private updateActiveSection(): void {
    const isAtBottom =
      window.innerHeight + Math.ceil(window.scrollY) >=
      document.documentElement.scrollHeight - 24;

    if (isAtBottom) {
      this.activeSection = this.sectionIds[this.sectionIds.length - 1];
      return;
    }

    const triggerLine = 180; // ระยะเผื่อความสูง Floating Navbar ด้านบน
    let current = this.sectionIds[0];

    for (const id of this.sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;

      const top = el.getBoundingClientRect().top;
      if (top <= triggerLine) {
        current = id;
      }
    }

    this.activeSection = current;
  }

  goToSection(sectionId: string): void {
    this.playClickSound(480);
    this.activeSection = sectionId;

    const scrollTarget = () => {
      const el = document.getElementById(sectionId);
      if (!el) return;

      const navOffset = 110;
      const y = el.getBoundingClientRect().top + window.scrollY - navOffset;
      window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
    };

    if (this.router.url.startsWith('/home')) {
      scrollTarget();
    } else {
      this.router.navigate(['/home']).then(() => setTimeout(scrollTarget, 80));
    }
  }

  updateClock(): void {
    const now = new Date();
    this.currentTime = now.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }

  toggleSound(): void {
    this.soundEnabled = !this.soundEnabled;
    if (this.soundEnabled) {
      this.playClickSound(520);
    }
  }

  toggleTheme(): void {
    this.playClickSound(this.darkMode ? 600 : 420);
    this.darkMode = !this.darkMode;
    document.documentElement.classList.toggle('dark', this.darkMode);
  }

  private playClickSound(startFreq = 450): void {
    if (!this.soundEnabled) return;

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(150, ctx.currentTime + 0.06);

    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.06);
  }
  toggleMobileMenu(): void {
  this.playClickSound(460);
  this.mobileMenuOpen = !this.mobileMenuOpen;
  document.body.style.overflow = this.mobileMenuOpen ? 'hidden' : '';
}

selectMobileSection(sectionId: string): void {
  this.mobileMenuOpen = false;
  document.body.style.overflow = '';
  this.goToSection(sectionId);
}
navItems = [
  { id: 'home', label: 'หน้าแรก' },
  { id: 'about', label: 'เกี่ยวกับผม' },
  { id: 'skills', label: 'ทักษะ' },
  { id: 'certifications', label: 'ใบรับรอง' },
  { id: 'projects', label: 'ผลงาน' },
  { id: 'contact', label: 'ติดต่อ' },
];
}