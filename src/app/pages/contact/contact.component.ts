import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  deleteDoc,
  doc,
  setDoc,
  onSnapshot,
  query,
  orderBy,
  Unsubscribe,
} from 'firebase/firestore';

export interface VisitorComment {
  id?: string;
  name: string;
  role?: string;
  message: string;
  createdAt: string;
  timestamp: number;
  authorKey?: string;
}

const firebaseConfig = {
  apiKey: 'AIzaSyDCxk9iHs6XQzHNI_83v656r1wWywmiLYM',
  authDomain: 'work-10d94.firebaseapp.com',
  projectId: 'work-10d94',
  storageBucket: 'work-10d94.firebasestorage.app',
  messagingSenderId: '1046668956937',
  appId: '1:1046668956937:web:813db6b03b4628f6caafd8',
  measurementId: 'G-LHLGBMC8MT',
};

const AUTHOR_STORAGE_KEY = 'guestbook_author_key_v1';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.component.html',
})
export class ContactComponent implements OnInit, OnDestroy {
  private app = initializeApp(firebaseConfig);
  private db = getFirestore(this.app);
  private commentsRef = collection(this.db, 'comments');
  private cdr = inject(ChangeDetectorRef);
  private unsubscribe?: Unsubscribe;

  readonly myAuthorKey = this.getOrCreateAuthorKey();

  copied = false;
  isSubmitting = false; // ไม่ได้ใช้แล้ว เก็บไว้เพื่อให้ HTML เดิมยังทำงานได้
  deletingId: string | null = null; // ไม่ได้ใช้แล้ว เก็บไว้เพื่อให้ HTML เดิมยังทำงานได้
  visitorName = '';
  visitorRole = '';
  visitorMessage = '';
  comments: VisitorComment[] = [];

  ngOnInit(): void {
    const q = query(this.commentsRef, orderBy('timestamp', 'desc'));
    this.unsubscribe = onSnapshot(q, (snapshot) => {
      this.comments = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
  }

  canDelete(item: VisitorComment): boolean {
    return Boolean(item.id && item.authorKey && item.authorKey === this.myAuthorKey);
  }

  addComment(): void {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message) return;

    const role = this.visitorRole.trim() || 'ผู้เยี่ยมชม';
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    // สร้าง id ล่วงหน้า เพื่อให้ข้อความที่โชว์ทันทีกับข้อมูลจาก Firestore เป็นรายการเดียวกัน (ไม่ซ้ำ)
    const docRef = doc(this.commentsRef);
    const data: Omit<VisitorComment, 'id'> = {
      name,
      role,
      message,
      createdAt: formattedDate,
      timestamp: now,
      authorKey: this.myAuthorKey,
    };

    // แสดงทันที + เคลียร์ฟอร์มทันที
    this.comments = [{ id: docRef.id, ...data }, ...this.comments];
    this.visitorName = '';
    this.visitorRole = '';
    this.visitorMessage = '';

    // ส่งไปเบื้องหลัง ไม่ต้องรอ
    setDoc(docRef, data).catch((err) => {
      console.error('Add comment failed:', err);
      this.comments = this.comments.filter((c) => c.id !== docRef.id);
      if (!this.visitorName) this.visitorName = name;
      if (!this.visitorRole && role !== 'ผู้เยี่ยมชม') this.visitorRole = role;
      if (!this.visitorMessage) this.visitorMessage = message;
      this.cdr.detectChanges();
      window.alert('ส่งข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  deleteComment(id?: string): void {
    if (!id) return;
    const target = this.comments.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    const backup = this.comments;
    this.comments = this.comments.filter((c) => c.id !== id);

    deleteDoc(doc(this.db, 'comments', id)).catch((err) => {
      console.error('Delete comment failed:', err);
      this.comments = backup;
      this.cdr.detectChanges();
      window.alert('ลบข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }

  private getOrCreateAuthorKey(): string {
    try {
      const existing = localStorage.getItem(AUTHOR_STORAGE_KEY);
      if (existing) return existing;
      const created =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(AUTHOR_STORAGE_KEY, created);
      return created;
    } catch {
      return 'guest-session';
    }
  }
}