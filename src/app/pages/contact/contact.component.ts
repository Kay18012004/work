import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface VisitorComment {
  id: string;
  name: string;
  role?: string;
  message: string;
  createdAt: string;
}

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.component.html'
})
export class ContactComponent implements OnInit {
  private readonly storageKey = 'portfolio_visitor_comments_v1';

  copied = false;
  visitorName = '';
  visitorRole = '';
  visitorMessage = '';

  comments: VisitorComment[] = [];

  ngOnInit(): void {
    const saved = localStorage.getItem(this.storageKey);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.comments = parsed;
        }
      } catch {
        // ใช้ค่าเริ่มต้นหากข้อมูลใน storage เสียหาย
      }
    }
  }

  addComment(): void {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message) return;

    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    const newEntry: VisitorComment = {
      id: Date.now().toString(),
      name,
      role: this.visitorRole.trim() || 'Visitor',
      message,
      createdAt: formattedDate
    };

    this.comments = [newEntry, ...this.comments];
    localStorage.setItem(this.storageKey, JSON.stringify(this.comments));

    this.visitorName = '';
    this.visitorRole = '';
    this.visitorMessage = '';
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
  deleteComment(id: string): void {
    this.comments = this.comments.filter(comment => comment.id !== id);
    localStorage.setItem(this.storageKey, JSON.stringify(this.comments));
  }
}