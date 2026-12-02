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
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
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
  authorUid: string;
  authorEmail?: string | null;
  authorPhoto?: string | null;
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
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);
  private commentsRef = collection(this.db, 'comments');
  private cdr = inject(ChangeDetectorRef);
  private unsubscribeComments?: Unsubscribe;
  private unsubscribeAuth?: Unsubscribe;

  currentUser: User | null = null;
  copied = false;
  isAuthLoading = false;
  isSubmitting = false;
  deletingId: string | null = null;
  brokenAvatars = new Set<string>();

  visitorName = '';
  visitorRole = '';
  visitorMessage = '';
  comments: VisitorComment[] = [];

  ngOnInit(): void {
    this.unsubscribeAuth = onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      if (user && !this.visitorName.trim() && user.displayName) {
        this.visitorName = user.displayName;
      }
      this.cdr.detectChanges();
    });

    const q = query(this.commentsRef, orderBy('timestamp', 'desc'));
    this.unsubscribeComments = onSnapshot(q, (snapshot) => {
      this.comments = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.unsubscribeComments?.();
    this.unsubscribeAuth?.();
  }

  canDelete(item: VisitorComment): boolean {
    return Boolean(this.currentUser && item.id && item.authorUid === this.currentUser.uid);
  }

  hasAvatar(item: VisitorComment): boolean {
    const key = item.id || item.authorUid || item.name;
    return Boolean(item.authorPhoto) && !this.brokenAvatars.has(key);
  }

  onAvatarError(item: VisitorComment): void {
    const key = item.id || item.authorUid || item.name;
    this.brokenAvatars.add(key);
    this.cdr.detectChanges();
  }

  async loginWithGoogle(): Promise<void> {
    if (this.isAuthLoading) return;
    this.isAuthLoading = true;
    this.cdr.detectChanges();
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(this.auth, provider);
    } catch (err) {
      console.error('Google sign-in failed:', err);
      window.alert('ล็อกอิน Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    } finally {
      this.isAuthLoading = false;
      this.cdr.detectChanges();
    }
  }

  async logoutGoogle(): Promise<void> {
    if (this.isAuthLoading) return;
    this.isAuthLoading = true;
    this.cdr.detectChanges();
    try {
      await signOut(this.auth);
    } catch (err) {
      console.error('Sign-out failed:', err);
    } finally {
      this.isAuthLoading = false;
      this.cdr.detectChanges();
    }
  }

  async addComment(): Promise<void> {
    if (!this.currentUser) {
      await this.loginWithGoogle();
      if (!this.currentUser) return;
    }

    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message || this.isSubmitting) return;

    const uid = this.currentUser.uid;
    const email = this.currentUser.email ?? null;
    const photo = this.currentUser.photoURL ?? null;
    const defaultName = this.currentUser.displayName || '';
    const role = this.visitorRole.trim() || 'ผู้เยี่ยมชม';
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    const docRef = doc(this.commentsRef);
    const data: Omit<VisitorComment, 'id'> = {
      name,
      role,
      message,
      createdAt: formattedDate,
      timestamp: now,
      authorUid: uid,
      authorEmail: email,
      authorPhoto: photo,
    };

    const previousComments = this.comments;
    this.comments = [{ id: docRef.id, ...data }, ...this.comments];
    this.visitorName = defaultName;
    this.visitorRole = '';
    this.visitorMessage = '';
    this.isSubmitting = true;
    this.cdr.detectChanges();

    try {
      await setDoc(docRef, data);
    } catch (err) {
      console.error('Add comment failed:', err);
      this.comments = previousComments;
      if (!this.visitorName.trim()) this.visitorName = name;
      if (!this.visitorRole.trim() && role !== 'ผู้เยี่ยมชม') this.visitorRole = role;
      if (!this.visitorMessage.trim()) this.visitorMessage = message;
      this.cdr.detectChanges();
      window.alert('ส่งข้อความไม่สำเร็จ กรุณาตรวจสอบสิทธิ์หรือลองใหม่อีกครั้ง');
    } finally {
      this.isSubmitting = false;
      this.cdr.detectChanges();
    }
  }

  deleteComment(id?: string): void {
    if (!id || !this.currentUser || this.deletingId) return;
    const target = this.comments.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    const backup = this.comments;
    this.deletingId = id;
    this.comments = this.comments.filter((c) => c.id !== id);
    this.cdr.detectChanges();

    deleteDoc(doc(this.db, 'comments', id))
      .catch((err) => {
        console.error('Delete comment failed:', err);
        this.comments = backup;
        this.cdr.detectChanges();
        window.alert('ลบข้อความไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      })
      .finally(() => {
        this.deletingId = null;
        this.cdr.detectChanges();
      });
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}