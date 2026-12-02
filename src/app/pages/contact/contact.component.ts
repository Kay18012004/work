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
  updateDoc,
  increment,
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
  authorUid: string | null;
  authorEmail?: string | null;
  authorPhoto?: string | null;
  likes?: number;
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

const LIKED_STORAGE_KEY = 'guestbook_liked_ids_v1';
const ADMIN_EMAIL = 'ka0634050473@gmail.com';

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './contact.component.html',
  styles: [
    `
      .card-in {
        animation: card-in 0.35s ease-out both;
      }
      .heart-pop {
        animation: heart-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1);
      }
      .heart-ring {
        animation: heart-ring 0.6s ease-out forwards;
      }
      @keyframes card-in {
        from {
          opacity: 0;
          transform: translateY(10px) scale(0.98);
        }
        to {
          opacity: 1;
          transform: none;
        }
      }
      @keyframes heart-pop {
        0% {
          transform: scale(1);
        }
        40% {
          transform: scale(1.5);
        }
        100% {
          transform: scale(1);
        }
      }
      @keyframes heart-ring {
        0% {
          opacity: 0.7;
          transform: scale(0.6);
        }
        100% {
          opacity: 0;
          transform: scale(2.2);
        }
      }
    `,
  ],
})
export class ContactComponent implements OnInit, OnDestroy {
  private app = initializeApp(firebaseConfig);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);
  private commentsRef = collection(this.db, 'comments');
  private cdr = inject(ChangeDetectorRef);
  private unsubscribeComments?: Unsubscribe;
  private unsubscribeAuth?: Unsubscribe;

  readonly maxMessageLength = 500;

  currentUser: User | null = null;
  copied = false;
  isAuthLoading = false;
  poppingId: string | null = null;
  likedIds = new Set<string>(this.loadLikedIds());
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

  trackById(_: number, item: VisitorComment): string | undefined {
    return item.id;
  }

  get isAdmin(): boolean {
    return Boolean(
      this.currentUser?.email &&
        this.currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
  }

  isMine(item: VisitorComment): boolean {
    return Boolean(this.currentUser && item.authorUid && item.authorUid === this.currentUser.uid);
  }

  canDelete(item: VisitorComment): boolean {
    return Boolean(item.id && (this.isAdmin || this.isMine(item)));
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

  likeCount(item: VisitorComment): number {
    return item.likes ?? 0;
  }

  get totalLikes(): number {
    return this.comments.reduce((sum, c) => sum + this.likeCount(c), 0);
  }

  isLiked(item: VisitorComment): boolean {
    return Boolean(item.id && this.likedIds.has(item.id));
  }

  sendHeart(item: VisitorComment): void {
    const id = item.id;
    if (!id) return;

    const wasLiked = this.likedIds.has(id);
    const prevLikes = this.likeCount(item);
    const nextLikes = wasLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1;
    const delta = wasLiked ? -1 : 1;

    if (wasLiked) {
      this.likedIds.delete(id);
    } else {
      this.likedIds.add(id);
      this.poppingId = id;
      setTimeout(() => {
        if (this.poppingId === id) {
          this.poppingId = null;
          this.cdr.detectChanges();
        }
      }, 650);
    }
    this.saveLikedIds();
    this.setLocalLikes(id, nextLikes);
    this.cdr.detectChanges();

    updateDoc(doc(this.db, 'comments', id), {
      likes: increment(delta),
    }).catch((err) => {
      console.error('Toggle heart failed:', err);
      if (wasLiked) {
        this.likedIds.add(id);
      } else {
        this.likedIds.delete(id);
      }
      this.saveLikedIds();
      this.setLocalLikes(id, prevLikes);
      this.cdr.detectChanges();
      window.alert('อัปเดตการกดใจไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  private setLocalLikes(id: string, nextLikes: number): void {
    this.comments = this.comments.map((c) => (c.id === id ? { ...c, likes: nextLikes } : c));
  }

  private loadLikedIds(): string[] {
    try {
      const raw = localStorage.getItem(LIKED_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  private saveLikedIds(): void {
    try {
      localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify([...this.likedIds]));
    } catch {
      // ข้ามหากเบราว์เซอร์ไม่อนุญาตให้ใช้ localStorage
    }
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

  addComment(): void {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message) return;

    const uid = this.currentUser?.uid ?? null;
    const email = this.currentUser?.email ?? null;
    const photo = this.currentUser?.photoURL ?? null;
    const defaultName = this.currentUser?.displayName || '';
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
      likes: 0,
    };

    this.comments = [{ id: docRef.id, ...data }, ...this.comments];
    this.visitorName = defaultName;
    this.visitorRole = '';
    this.visitorMessage = '';
    this.cdr.detectChanges();

    setDoc(docRef, data).catch((err) => {
      console.error('Add comment failed:', err);
      this.comments = this.comments.filter((c) => c.id !== docRef.id);
      if (!this.visitorName.trim()) this.visitorName = name;
      if (!this.visitorRole.trim() && role !== 'ผู้เยี่ยมชม') this.visitorRole = role;
      if (!this.visitorMessage.trim()) this.visitorMessage = message;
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
    this.cdr.detectChanges();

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
}