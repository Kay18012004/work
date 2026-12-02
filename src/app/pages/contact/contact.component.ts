import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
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
  private unsubscribe?: Unsubscribe;

  readonly myAuthorKey = this.getOrCreateAuthorKey();

  copied = false;
  isSubmitting = false;
  deletingId: string | null = null;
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
    });
  }

  ngOnDestroy(): void {
    this.unsubscribe?.();
  }

  canDelete(item: VisitorComment): boolean {
    return Boolean(item.id && item.authorKey && item.authorKey === this.myAuthorKey);
  }

  async addComment(): Promise<void> {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message || this.isSubmitting) return;

    const role = this.visitorRole.trim() || 'ผู้เยี่ยมชม';
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    // เคลียร์ช่องกรอกทันทีเพื่อให้ผู้ใช้พิมพ์ต่อหรือเห็นว่าส่งแล้วได้ไว
    this.visitorName = '';
    this.visitorRole = '';
    this.visitorMessage = '';
    this.isSubmitting = true;

    try {
      await addDoc(this.commentsRef, {
        name,
        role,
        message,
        createdAt: formattedDate,
        timestamp: now,
        authorKey: this.myAuthorKey,
      });
    } catch (err) {
      console.error('Add comment failed:', err);
      // คืนข้อความกลับให้ผู้ใช้หากส่งไม่สำเร็จ
      if (!this.visitorName) this.visitorName = name;
      if (!this.visitorRole && role !== 'ผู้เยี่ยมชม') this.visitorRole = role;
      if (!this.visitorMessage) this.visitorMessage = message;
      window.alert('ส่งข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isSubmitting = false;
    }
  }

  async deleteComment(id?: string): Promise<void> {
    if (!id || this.deletingId) return;
    const target = this.comments.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    this.deletingId = id;
    try {
      await deleteDoc(doc(this.db, 'comments', id));
    } catch (err) {
      console.error('Delete comment failed:', err);
      window.alert('ลบข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.deletingId = null;
    }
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