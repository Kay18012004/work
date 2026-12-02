import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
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
  timestamp?: number;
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

  copied = false;
  isSubmitting = false;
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

  async addComment(): Promise<void> {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message || this.isSubmitting) return;

    this.isSubmitting = true;
    try {
      const now = new Date();
      const formattedDate = now.toLocaleDateString('th-TH', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });

      const newEntry: VisitorComment = {
        name,
        role: this.visitorRole.trim() || 'ผู้เยี่ยมชม',
        message,
        createdAt: formattedDate,
        timestamp: Date.now(),
      };

      await addDoc(this.commentsRef, newEntry);
      this.visitorName = '';
      this.visitorRole = '';
      this.visitorMessage = '';
    } finally {
      this.isSubmitting = false;
    }
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}