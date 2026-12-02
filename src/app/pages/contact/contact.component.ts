import {
  ChangeDetectorRef,
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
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

export interface ReplyTarget {
  id: string;
  name: string;
  message: string;
}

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
  isDev?: boolean;
  replyTo?: ReplyTarget | null;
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

const LIKED_COMMENTS_KEY = 'guestbook_liked_comments_v1';
const LIKED_CHATS_KEY = 'guestbook_liked_chats_v1';
const ADMIN_EMAIL = 'ka0634650473@gmail.com';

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
      .chat-drawer-in {
        animation: chat-drawer-in 0.25s cubic-bezier(0.16, 1, 0.3, 1) both;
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
      @keyframes chat-drawer-in {
        from {
          opacity: 0;
          transform: translateY(16px) scale(0.96);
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
  @ViewChild('chatScrollBox') chatScrollBox?: ElementRef<HTMLDivElement>;

  private app = initializeApp(firebaseConfig);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);
  private commentsRef = collection(this.db, 'comments');
  private chatsRef = collection(this.db, 'chat_messages');
  private cdr = inject(ChangeDetectorRef);
  private unsubscribeComments?: Unsubscribe;
  private unsubscribeChats?: Unsubscribe;
  private unsubscribeAuth?: Unsubscribe;

  readonly maxMessageLength = 500;

  currentUser: User | null = null;
  copied = false;
  isAuthLoading = false;
  poppingId: string | null = null;
  likedCommentIds = new Set<string>(this.loadLikedIds(LIKED_COMMENTS_KEY));
  likedChatIds = new Set<string>(this.loadLikedIds(LIKED_CHATS_KEY));
  brokenAvatars = new Set<string>();

  // สถานะสำหรับหน้าต่างแชท
  isChatOpen = false;
  chatName = '';
  chatMessage = '';
  replyingTo: ReplyTarget | null = null;
  chatMessages: VisitorComment[] = [];

  // สถานะสำหรับข้อความสมุดเยี่ยมชมบนหน้า Contact
  visitorName = '';
  visitorRole = '';
  visitorMessage = '';
  comments: VisitorComment[] = [];

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isChatOpen) {
      this.closeChat();
    }
  }

  ngOnInit(): void {
    this.unsubscribeAuth = onAuthStateChanged(this.auth, (user) => {
      this.currentUser = user;
      if (user?.displayName) {
        if (!this.visitorName.trim()) this.visitorName = user.displayName;
        if (!this.chatName.trim()) this.chatName = user.displayName;
      }
      this.cdr.detectChanges();
    });

    const commentsQuery = query(this.commentsRef, orderBy('timestamp', 'desc'));
    this.unsubscribeComments = onSnapshot(commentsQuery, (snapshot) => {
      this.comments = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });

    const chatsQuery = query(this.chatsRef, orderBy('timestamp', 'asc'));
    this.unsubscribeChats = onSnapshot(chatsQuery, (snapshot) => {
      this.chatMessages = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<VisitorComment, 'id'>),
      }));
      this.cdr.detectChanges();
    });
  }

  ngOnDestroy(): void {
    this.unsubscribeComments?.();
    this.unsubscribeChats?.();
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

  isDevComment(item: VisitorComment): boolean {
    return Boolean(
      item.isDev ||
        (item.authorEmail &&
          item.authorEmail.toLowerCase() === ADMIN_EMAIL.toLowerCase())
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

  formatChatTime(item: VisitorComment): string {
    if (!item.timestamp) return item.createdAt;
    return new Date(item.timestamp).toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  openChat(): void {
    this.isChatOpen = true;
    this.cdr.detectChanges();
    this.scrollChatToBottom();
  }

  closeChat(): void {
    this.isChatOpen = false;
    this.replyingTo = null;
    this.cdr.detectChanges();
  }

  startReply(item: VisitorComment): void {
    if (!item.id) return;
    this.replyingTo = {
      id: item.id,
      name: item.name,
      message: item.message.length > 70 ? item.message.slice(0, 70) + '...' : item.message,
    };
    this.cdr.detectChanges();
  }

  cancelReply(): void {
    this.replyingTo = null;
    this.cdr.detectChanges();
  }

  private scrollChatToBottom(): void {
    setTimeout(() => {
      const el = this.chatScrollBox?.nativeElement;
      if (el) {
        el.scrollTop = el.scrollHeight;
      }
    }, 60);
  }

  likeCount(item: VisitorComment): number {
    return item.likes ?? 0;
  }

  get totalLikes(): number {
    return this.comments.reduce((sum, c) => sum + this.likeCount(c), 0);
  }

  isLikedComment(item: VisitorComment): boolean {
    return Boolean(item.id && this.likedCommentIds.has(item.id));
  }

  isLikedChat(item: VisitorComment): boolean {
    return Boolean(item.id && this.likedChatIds.has(item.id));
  }

  sendCommentHeart(item: VisitorComment): void {
    this.toggleHeartOnCollection('comments', this.likedCommentIds, LIKED_COMMENTS_KEY, item, (nextList) => {
      this.comments = nextList;
    });
  }

  sendChatHeart(item: VisitorComment): void {
    this.toggleHeartOnCollection('chat_messages', this.likedChatIds, LIKED_CHATS_KEY, item, (nextList) => {
      this.chatMessages = nextList;
    });
  }

  private toggleHeartOnCollection(
    collectionName: 'comments' | 'chat_messages',
    likedSet: Set<string>,
    storageKey: string,
    item: VisitorComment,
    applyList: (next: VisitorComment[]) => void
  ): void {
    const id = item.id;
    if (!id) return;

    const currentList = collectionName === 'comments' ? this.comments : this.chatMessages;
    const wasLiked = likedSet.has(id);
    const prevLikes = this.likeCount(item);
    const nextLikes = wasLiked ? Math.max(0, prevLikes - 1) : prevLikes + 1;
    const delta = wasLiked ? -1 : 1;

    if (wasLiked) {
      likedSet.delete(id);
    } else {
      likedSet.add(id);
      this.poppingId = id;
      setTimeout(() => {
        if (this.poppingId === id) {
          this.poppingId = null;
          this.cdr.detectChanges();
        }
      }, 650);
    }
    this.saveLikedIds(storageKey, likedSet);
    applyList(currentList.map((c) => (c.id === id ? { ...c, likes: nextLikes } : c)));
    this.cdr.detectChanges();

    updateDoc(doc(this.db, collectionName, id), {
      likes: increment(delta),
    }).catch((err) => {
      console.error('Toggle heart failed:', err);
      if (wasLiked) {
        likedSet.add(id);
      } else {
        likedSet.delete(id);
      }
      this.saveLikedIds(storageKey, likedSet);
      applyList(currentList.map((c) => (c.id === id ? { ...c, likes: prevLikes } : c)));
      this.cdr.detectChanges();
      window.alert('อัปเดตการกดใจไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  private loadLikedIds(storageKey: string): string[] {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
    } catch {
      return [];
    }
  }

  private saveLikedIds(storageKey: string, likedSet: Set<string>): void {
    try {
      localStorage.setItem(storageKey, JSON.stringify([...likedSet]));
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

  sendChatComment(): void {
    const senderName = (this.currentUser?.displayName || this.chatName).trim();
    const message = this.chatMessage.trim();
    if (!senderName || !message) return;

    const replySnapshot = this.replyingTo ? { ...this.replyingTo } : null;
    const previousMessage = this.chatMessage;
    const isAdminUser = this.isAdmin;
    const uid = this.currentUser?.uid ?? null;
    const email = this.currentUser?.email ?? null;
    const photo = this.currentUser?.photoURL ?? null;
    const now = Date.now();
    const formattedDate = new Date(now).toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });

    this.chatMessage = '';
    this.replyingTo = null;

    const docRef = doc(this.chatsRef);
    const data: Omit<VisitorComment, 'id'> = {
      name: senderName,
      role: isAdminUser ? 'DEV' : 'ผู้แชท',
      message,
      createdAt: formattedDate,
      timestamp: now,
      authorUid: uid,
      authorEmail: email,
      authorPhoto: photo,
      likes: 0,
      isDev: isAdminUser,
      replyTo: replySnapshot,
    };

    this.chatMessages = [...this.chatMessages, { id: docRef.id, ...data }];
    this.cdr.detectChanges();
    this.scrollChatToBottom();

    setDoc(docRef, data).catch((err) => {
      console.error('Send chat message failed:', err);
      this.chatMessages = this.chatMessages.filter((c) => c.id !== docRef.id);
      this.replyingTo = replySnapshot;
      if (!this.chatMessage.trim()) {
        this.chatMessage = previousMessage;
      }
      this.cdr.detectChanges();
      window.alert('ส่งข้อความแชทไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  addComment(): void {
    const name = this.visitorName.trim();
    const message = this.visitorMessage.trim();
    if (!name || !message) return;

    const previousName = this.visitorName;
    const previousRole = this.visitorRole;
    const previousMessage = this.visitorMessage;
    const defaultName = this.currentUser?.displayName || '';
    const isAdminUser = this.isAdmin;
    const uid = this.currentUser?.uid ?? null;
    const email = this.currentUser?.email ?? null;
    const photo = this.currentUser?.photoURL ?? null;
    const role = previousRole.trim() || (isAdminUser ? 'DEV' : 'ผู้เยี่ยมชม');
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
      isDev: isAdminUser,
      replyTo: null,
    };

    this.comments = [{ id: docRef.id, ...data }, ...this.comments];
    this.visitorName = defaultName;
    this.visitorRole = '';
    this.visitorMessage = '';
    this.cdr.detectChanges();

    setDoc(docRef, data).catch((err) => {
      console.error('Add comment failed:', err);
      this.comments = this.comments.filter((c) => c.id !== docRef.id);
      if (!this.visitorName.trim()) this.visitorName = previousName;
      if (!this.visitorRole.trim()) this.visitorRole = previousRole;
      if (!this.visitorMessage.trim()) this.visitorMessage = previousMessage;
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

  deleteChatMessage(id?: string): void {
    if (!id) return;
    const target = this.chatMessages.find((c) => c.id === id);
    if (!target || !this.canDelete(target)) return;

    const backup = this.chatMessages;
    this.chatMessages = this.chatMessages.filter((c) => c.id !== id);
    this.cdr.detectChanges();

    deleteDoc(doc(this.db, 'chat_messages', id)).catch((err) => {
      console.error('Delete chat message failed:', err);
      this.chatMessages = backup;
      this.cdr.detectChanges();
      window.alert('ลบข้อความแชทไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
    });
  }

  copyEmail(email: string): void {
    navigator.clipboard?.writeText(email);
    this.copied = true;
    setTimeout(() => (this.copied = false), 2000);
  }
}