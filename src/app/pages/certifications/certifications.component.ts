import { Component, HostListener } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface CertificateItem {
  id: string;
  badgeDate: string;
  issuer: string;
  title: string;
  verifyId: string;
  image: string;
  verifyUrl: string;
}

@Component({
  selector: 'app-certifications',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './certifications.component.html'
})
export class CertificationsComponent {
  certificates: CertificateItem[] = [
    {
      id: 'ct-2025',
      badgeDate: 'NOV 19, 2025',
      issuer: 'IT SPECIALIST • PEARSON / CERTIPORT',
      title: 'Computational Thinking',
      verifyId: 'LdpF-s4q7',
      image: 'assets/img/Computational Thinking_page-0001.jpg',
      verifyUrl: 'https://verify.certiport.com'
    },
    {
      id: 'swift-2024',
      badgeDate: 'DEC 2, 2024',
      issuer: 'APPLE CERTIFICATION • CERTIPORT',
      title: 'App Development with Swift Associate',
      verifyId: '5PeK-4wxG',
      image: 'assets/img/App Development with Swift  Associate_page-0001.jpg',
      verifyUrl: 'https://verify.certiport.com'
    },
    {
      id: 'da-2024',
      badgeDate: 'NOV 25, 2024',
      issuer: 'IT SPECIALIST • PEARSON / CERTIPORT',
      title: 'Data Analytics',
      verifyId: '5oPd-4wvD',
      image: 'assets/img/Data Analytics_page-0001.jpg',
      verifyUrl: 'https://verify.certiport.com'
    }
  ];

  activeIndex = 0;
  selectedImage: string | null = null;
  selectedTitle = '';

  private touchStartX = 0;

  prev(): void {
    const total = this.certificates.length;
    this.activeIndex = (this.activeIndex - 1 + total) % total;
  }

  next(): void {
    const total = this.certificates.length;
    this.activeIndex = (this.activeIndex + 1) % total;
  }

  selectIndex(index: number): void {
    this.activeIndex = index;
  }

  getCardStyle(index: number): { [key: string]: string } {
    const total = this.certificates.length;
    let offset = index - this.activeIndex;
    if (offset > total / 2) offset -= total;
    if (offset < -total / 2) offset += total;

    if (offset === 0) {
      return {
        transform: 'translate3d(0%, 0px, 0px) scale(1) rotateY(0deg)',
        opacity: '1',
        zIndex: '30',
        filter: 'brightness(1)'
      };
    }

    if (offset === -1) {
      return {
        transform: 'translate3d(-62%, 14px, -120px) scale(0.84) rotateY(12deg)',
        opacity: '0.62',
        zIndex: '20',
        filter: 'brightness(0.88)'
      };
    }

    if (offset === 1) {
      return {
        transform: 'translate3d(62%, 14px, -120px) scale(0.84) rotateY(-12deg)',
        opacity: '0.62',
        zIndex: '20',
        filter: 'brightness(0.88)'
      };
    }

    return {
      transform: `translate3d(${offset * 88}%, 24px, -220px) scale(0.75)`,
      opacity: '0',
      zIndex: '10',
      filter: 'brightness(0.75)'
    };
  }

  onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0]?.clientX ?? 0;
  }

  onTouchEnd(event: TouchEvent): void {
    const endX = event.changedTouches[0]?.clientX ?? 0;
    const diff = endX - this.touchStartX;
    if (Math.abs(diff) > 40) {
      if (diff > 0) this.prev();
      else this.next();
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (this.selectedImage) {
      if (event.key === 'Escape') this.closePreview();
      return;
    }
    if (event.key === 'ArrowLeft') this.prev();
    if (event.key === 'ArrowRight') this.next();
  }

  openPreview(imgUrl: string, title: string): void {
    this.selectedImage = imgUrl;
    this.selectedTitle = title;
  }

  closePreview(): void {
    this.selectedImage = null;
    this.selectedTitle = '';
  }
}