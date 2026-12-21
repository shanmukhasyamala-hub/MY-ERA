import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  verifyBeforeUpdateEmail,
  type User,
} from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import {
  createUserGoal,
  createUserHabit,
  createUserProfile,
  deleteAllUserData,
  deleteUserGoal,
  deleteUserHabit,
  getUserProfile,
  listUserGoals,
  listUserHabits,
  toggleUserHabitToday,
  updateUserGoalDetails,
  updateUserGoalProgress,
  updateUserProfileDetails,
  updateUserThemePreferences,
} from '../services/userService';
import { useTheme } from './useTheme';
import { getCompanionForTheme, getThemeConfig } from '../themes/themeConfig';
import { computeLevelFromXp } from '../utils/lifeMath';
import type {
  CheckItem,
  DreamCategory,
  OnboardingDraft,
  UniverseId,
  UserGoal,
  UserHabit,
  UserProfile,
} from '../types';

interface AuthContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  goals: UserGoal[];
  habits: UserHabit[];
  emailVerificationPending: boolean;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (displayName: string, email: string, password: string) => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshVerificationStatus: () => Promise<boolean>;
  logout: () => Promise<void>;
  updateAccountEmail: (newEmail: string, currentPassword?: string) => Promise<void>;
  updateAccountPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  completeOnboarding: (draft: OnboardingDraft, skipped?: boolean) => Promise<void>;
  saveProfileChanges: (updates: Partial<UserProfile>) => Promise<void>;
  switchUniverseAndPersist: (universeId: UniverseId, companionArchetype?: string) => Promise<void>;
  updateThemeTogglesAndPersist: (updates: {
    customCursorEnabled?: boolean;
    chiptuneAudioEnabled?: boolean;
    ambient3dEnabled?: boolean;
    sfxEnabled?: boolean;
  }) => Promise<void>;
  addGoal: (input: {
    title: string;
    lifeArea: string;
    targetDate?: string;
    category?: DreamCategory;
    notes?: string;
    imageUrl?: string;
    boardOrder?: number;
    milestones?: CheckItem[];
  }) => Promise<void>;
  editGoal: (
    goalId: string,
    updates: Partial<{
      title: string;
      lifeArea: string;
      targetDate: string;
      progress: number;
      status: 'active' | 'completed' | 'archived';
      category: DreamCategory;
      notes: string;
      imageUrl: string;
      boardOrder: number;
      milestones: CheckItem[];
    }>
  ) => Promise<void>;
  setGoalProgress: (
    goalId: string,
    progress: number,
    status: 'active' | 'completed' | 'archived'
  ) => Promise<void>;
  removeGoal: (goalId: string) => Promise<void>;
  addHabit: (input: { title: string; cadence?: 'daily' | 'weekdays' | 'weekly' }) => Promise<void>;
  toggleHabit: (habit: UserHabit) => Promise<void>;
  removeHabit: (habitId: string) => Promise<void>;
  refreshHabits: () => Promise<void>;
  patchHabitLocal: (habitId: string, updates: Partial<UserHabit>) => void;
  patchLifeXpLocal: (nextXp: number) => void;
  awardLifeXp: (delta: number, reason?: string) => Promise<void>;
  claimMissionReward: (missionKey: string, xpReward: number, label: string) => Promise<boolean>;
  toggleEquippedDecoration: (decorationId: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function formatAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in your Firebase Console (Authentication → Sign-in method → Email/Password). You can use Google Sign-In right now, or enable Email/Password in Firebase Console.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/weak-password':
      return 'Choose a password with at least 6 characters.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email or password. Double-check your details or reset your password.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this page and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/requires-recent-login':
      return 'For your security, please sign out and sign back in before deleting your account.';
    default:
      return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const {
    universeId,
    theme,
    companion,
    setUniverse,
    setCompanionArchetype,
    setCustomCursorEnabled,
    setChiptuneAudioEnabled,
    setSfxEnabled,
    setAmbient3dEnabled,
    triggerWow,
    notify,
  } = useTheme();

  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [goals, setGoals] = useState<UserGoal[]>([]);
  const [habits, setHabits] = useState<UserHabit[]>([]);
  const lifeXpRef = useRef<number>(0);

  useEffect(() => {
    lifeXpRef.current = profile?.lifeXp ?? 0;
  }, [profile?.lifeXp]);

  const emailVerificationPending = Boolean(user && !user.emailVerified);

  const hydrateUserData = useCallback(
    async (firebaseUser: User) => {
      setProfileLoading(true);
      try {
        const existingProfile = await getUserProfile(firebaseUser.uid);
        if (existingProfile) {
          setProfile(existingProfile);
          lifeXpRef.current = existingProfile.lifeXp ?? 0;
          setUniverse(existingProfile.selectedUniverse, { silent: true });
          setCompanionArchetype(existingProfile.companionArchetype);
          setCustomCursorEnabled(existingProfile.customCursorEnabled);
          setChiptuneAudioEnabled(existingProfile.chiptuneAudioEnabled);
          if (existingProfile.sfxEnabled !== undefined) {
            setSfxEnabled(existingProfile.sfxEnabled);
          }
          if (existingProfile.ambient3dEnabled !== undefined) {
            setAmbient3dEnabled(existingProfile.ambient3dEnabled);
          }
          const [loadedGoals, loadedHabits] = await Promise.all([
            listUserGoals(firebaseUser.uid),
            listUserHabits(firebaseUser.uid),
          ]);
          setGoals(loadedGoals);
          setHabits(loadedHabits);
        } else {
          setProfile(null);
          setGoals([]);
          setHabits([]);
        }
      } catch (err) {
        console.error('Failed to hydrate user data:', err);
        notify('Sync notice', 'Unable to load your profile right now.', 'warning');
      } finally {
        setProfileLoading(false);
      }
    },
    [
      setUniverse,
      setCompanionArchetype,
      setCustomCursorEnabled,
      setChiptuneAudioEnabled,
      setSfxEnabled,
      setAmbient3dEnabled,
      notify,
    ]
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void hydrateUserData(nextUser);
      } else {
        setProfile(null);
        setGoals([]);
        setHabits([]);
        setProfileLoading(false);
      }
    });
    return unsubscribe;
  }, [hydrateUserData]);

  const signInWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const registerWithEmail = useCallback(
    async (displayName: string, email: string, password: string) => {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      if (displayName.trim()) {
        await updateProfile(cred.user, { displayName: displayName.trim() });
      }
      try {
        await sendEmailVerification(cred.user);
      } catch (verifyErr) {
        console.warn('Email verification send skipped:', verifyErr);
      }
      setUser({ ...cred.user } as User);
    },
    []
  );

  const loginWithEmail = useCallback(async (email: string, password: string) => {
    await signInWithEmailAndPassword(auth, email.trim(), password);
  }, []);

  const sendPasswordReset = useCallback(async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
  }, []);

  const resendVerificationEmail = useCallback(async () => {
    if (!auth.currentUser) return;
    await sendEmailVerification(auth.currentUser);
    notify('Verification email sent', 'Check your inbox and click the verification link.', 'success');
  }, [notify]);

  const refreshVerificationStatus = useCallback(async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    const verified = Boolean(auth.currentUser.emailVerified);
    setUser(auth.currentUser);
    if (verified) {
      await hydrateUserData(auth.currentUser);
      notify('Email verified', 'Welcome to MY ERA.', 'success');
    } else {
      notify('Not verified yet', 'Open the verification link in your email, then tap refresh again.', 'warning');
    }
    return verified;
  }, [hydrateUserData, notify]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setGoals([]);
    setHabits([]);
    notify('Signed out', 'Your universe is safely saved for when you return.', 'info');
  }, [notify]);

  const updateAccountEmail = useCallback(
    async (newEmail: string, currentPassword?: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) throw new Error('You must be signed in.');
      const trimmed = newEmail.trim();
      if (!trimmed || !trimmed.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }
      if (currentPassword && currentUser.email) {
        const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
        await reauthenticateWithCredential(currentUser, cred);
      }
      await verifyBeforeUpdateEmail(currentUser, trimmed);
      notify(
        'Verification Sent',
        `Check ${trimmed} and click the verification link to complete your email change.`,
        'success'
      );
    },
    [notify]
  );

  const updateAccountPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser || !currentUser.email) {
        throw new Error('Password changes are available for email/password accounts.');
      }
      if (newPassword.length < 6) {
        throw new Error('New password must be at least 6 characters.');
      }
      const cred = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, cred);
      await updatePassword(currentUser, newPassword);
      notify('Password Updated', 'Your Firebase account password has been changed.', 'success');
    },
    [notify]
  );

  const completeOnboarding = useCallback(
    async (draft: OnboardingDraft, skipped = false) => {
      if (!auth.currentUser) throw new Error('You must be signed in to save onboarding.');
      const uid = auth.currentUser.uid;
      const chosenTheme = getThemeConfig(draft.selectedUniverse || universeId);
      const chosenCompanion = getCompanionForTheme(
        chosenTheme,
        draft.companionArchetype || companion.id
      );

      let savedProfile: UserProfile;
      if (!profile) {
        savedProfile = await createUserProfile({
          uid,
          email: auth.currentUser.email || 'explorer@myera.app',
          displayName: draft.displayName || auth.currentUser.displayName || 'Explorer',
          photoURL: auth.currentUser.photoURL || undefined,
          selectedUniverse: chosenTheme.id,
          companionArchetype: chosenCompanion.id,
          onboardingCompleted: !skipped,
          onboardingSkipped: skipped,
          draft,
        });
      } else {
        await updateUserProfileDetails(uid, {
          displayName: draft.displayName || profile.displayName,
          birthday: draft.birthday,
          timezone: draft.timezone,
          language: draft.language,
          interests: draft.interests,
          selectedUniverse: chosenTheme.id,
          companionArchetype: chosenCompanion.id,
          lifeAreas: draft.lifeAreas,
          habitPreferences: draft.habitPreferences,
          attendanceTarget: draft.attendanceTarget,
          monthlyBudget: draft.monthlyBudget,
          currency: draft.currency,
          onboardingCompleted: !skipped,
          onboardingSkipped: skipped,
        });
        savedProfile = (await getUserProfile(uid)) || profile;
      }

      // Persist initial goals & habits if provided during onboarding (bounded cleanly)
      const createdGoals: UserGoal[] = [];
      for (const g of draft.initialGoals.slice(0, 5)) {
        if (g.title.trim()) {
          const docGoal = await createUserGoal(uid, g);
          createdGoals.push(docGoal);
        }
      }

      const createdHabits: UserHabit[] = [];
      for (const habitTitle of draft.habitPreferences.slice(0, 5)) {
        if (habitTitle.trim()) {
          const docHabit = await createUserHabit(uid, { title: habitTitle, cadence: 'daily' });
          createdHabits.push(docHabit);
        }
      }

      setProfile(savedProfile);
      setUniverse(savedProfile.selectedUniverse, { silent: true });
      setCompanionArchetype(savedProfile.companionArchetype);
      if (createdGoals.length) {
        setGoals((prev) => [...createdGoals, ...prev]);
      }
      if (createdHabits.length) {
        setHabits((prev) => [...createdHabits, ...prev]);
      }
      if (!skipped) {
        triggerWow();
      }
      notify(
        skipped ? 'Welcome to MY ERA' : 'Your Era is Ready',
        skipped
          ? 'You can personalize your profile anytime in Account settings.'
          : `Universe calibrated to ${chosenTheme.name}.`,
        'success'
      );
    },
    [
      profile,
      universeId,
      companion.id,
      setUniverse,
      setCompanionArchetype,
      triggerWow,
      notify,
    ]
  );

  const saveProfileChanges = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!auth.currentUser) return;
      const uid = auth.currentUser.uid;
      await updateUserProfileDetails(uid, updates);
      if (updates.displayName && updates.displayName !== auth.currentUser.displayName) {
        await updateProfile(auth.currentUser, { displayName: updates.displayName }).catch(() => {});
      }
      const fresh = await getUserProfile(uid);
      if (fresh) {
        setProfile(fresh);
      }
      notify('Profile updated', 'All changes saved securely to your account.', 'success');
    },
    [notify]
  );

  const switchUniverseAndPersist = useCallback(
    async (nextUniverseId: UniverseId, nextCompanionId?: string) => {
      const nextTheme = getThemeConfig(nextUniverseId);
      const nextComp = getCompanionForTheme(nextTheme, nextCompanionId);
      setUniverse(nextTheme.id);
      setCompanionArchetype(nextComp.id);

      if (auth.currentUser && auth.currentUser.emailVerified && profile) {
        await updateUserThemePreferences(auth.currentUser.uid, {
          selectedUniverse: nextTheme.id,
          companionArchetype: nextComp.id,
        });
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                selectedUniverse: nextTheme.id,
                companionArchetype: nextComp.id,
              }
            : prev
        );
      }
    },
    [profile, setUniverse, setCompanionArchetype]
  );

  const updateThemeTogglesAndPersist = useCallback(
    async (updates: {
      customCursorEnabled?: boolean;
      chiptuneAudioEnabled?: boolean;
      ambient3dEnabled?: boolean;
      sfxEnabled?: boolean;
    }) => {
      if (updates.customCursorEnabled !== undefined) {
        setCustomCursorEnabled(updates.customCursorEnabled);
      }
      if (updates.chiptuneAudioEnabled !== undefined) {
        setChiptuneAudioEnabled(updates.chiptuneAudioEnabled);
      }
      if (updates.sfxEnabled !== undefined) {
        setSfxEnabled(updates.sfxEnabled);
      }
      if (updates.ambient3dEnabled !== undefined) {
        setAmbient3dEnabled(updates.ambient3dEnabled);
      }
      if (auth.currentUser && auth.currentUser.emailVerified && profile) {
        await updateUserThemePreferences(auth.currentUser.uid, updates);
        setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      }
    },
    [
      profile,
      setCustomCursorEnabled,
      setChiptuneAudioEnabled,
      setSfxEnabled,
      setAmbient3dEnabled,
    ]
  );

  const awardLifeXp = useCallback(
    async (delta: number, reason?: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || delta === 0) return;
      const prevXp = lifeXpRef.current;
      const nextXp = Math.max(0, Math.min(10_000_000, prevXp + Math.round(delta)));
      const prevLevel = computeLevelFromXp(prevXp).level;
      const nextLevel = computeLevelFromXp(nextXp).level;
      lifeXpRef.current = nextXp;
      setProfile((prev) => (prev ? { ...prev, lifeXp: nextXp } : prev));

      if (nextLevel > prevLevel) {
        triggerWow(
          `LEVEL ${nextLevel} REACHED!`,
          `New collectibles unlocked in ${theme.name}${reason ? ` · ${reason}` : ''}.`
        );
        notify(
          `Level ${nextLevel} Unlocked!`,
          `You reached ${nextXp.toLocaleString()} Life XP. Check Rewards & Badges for new theme collectibles.`,
          'success'
        );
      }

      try {
        await updateUserProfileDetails(uid, { lifeXp: nextXp });
      } catch (err) {
        console.warn('XP sync error:', err);
      }
    },
    [triggerWow, notify, theme.name]
  );

  const claimMissionReward = useCallback(
    async (missionKey: string, xpReward: number, label: string): Promise<boolean> => {
      const uid = auth.currentUser?.uid;
      if (!uid || !profile) return false;
      const currentGam = profile.gamification || {
        claimedMissionKeys: [],
        equippedDecorations: [],
      };
      if (currentGam.claimedMissionKeys.includes(missionKey)) return false;

      const nextClaimed = [...currentGam.claimedMissionKeys.slice(-118), missionKey];
      const nextGam = {
        claimedMissionKeys: nextClaimed,
        equippedDecorations: currentGam.equippedDecorations || [],
      };

      const prevXp = lifeXpRef.current;
      const nextXp = Math.max(0, Math.min(10_000_000, prevXp + Math.max(0, Math.round(xpReward))));
      const prevLevel = computeLevelFromXp(prevXp).level;
      const nextLevel = computeLevelFromXp(nextXp).level;
      lifeXpRef.current = nextXp;

      setProfile((prev) =>
        prev ? { ...prev, lifeXp: nextXp, gamification: nextGam } : prev
      );

      await updateUserProfileDetails(uid, { lifeXp: nextXp, gamification: nextGam });

      if (nextLevel > prevLevel) {
        triggerWow(
          `LEVEL ${nextLevel} REACHED!`,
          `${label} (+${xpReward} XP) unlocked new theme rewards!`
        );
      } else {
        triggerWow(`+${xpReward} XP`, label);
      }
      notify(`Mission claimed (+${xpReward} XP)`, label, 'success');
      return true;
    },
    [profile, triggerWow, notify]
  );

  const toggleEquippedDecoration = useCallback(
    async (decorationId: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !profile) return;
      const currentGam = profile.gamification || {
        claimedMissionKeys: [],
        equippedDecorations: [],
      };
      const exists = currentGam.equippedDecorations.includes(decorationId);
      const nextEquipped = exists
        ? currentGam.equippedDecorations.filter((id) => id !== decorationId)
        : [...currentGam.equippedDecorations, decorationId].slice(-40);
      const nextGam = {
        claimedMissionKeys: currentGam.claimedMissionKeys || [],
        equippedDecorations: nextEquipped,
      };
      setProfile((prev) => (prev ? { ...prev, gamification: nextGam } : prev));
      await updateUserProfileDetails(uid, { gamification: nextGam });
      notify(
        exists ? 'Collectible stored in gallery' : 'Collectible pinned to your workspace',
        undefined,
        'info'
      );
    },
    [profile, notify]
  );

  const addGoal = useCallback(
    async (input: {
      title: string;
      lifeArea: string;
      targetDate?: string;
      category?: DreamCategory;
      notes?: string;
      imageUrl?: string;
      boardOrder?: number;
      milestones?: CheckItem[];
    }) => {
      if (!auth.currentUser) return;
      const created = await createUserGoal(auth.currentUser.uid, input);
      setGoals((prev) => [created, ...prev]);
      notify('Dream added', created.title, 'success');
    },
    [notify]
  );

  const editGoal = useCallback(
    async (
      goalId: string,
      updates: Partial<{
        title: string;
        lifeArea: string;
        targetDate: string;
        progress: number;
        status: 'active' | 'completed' | 'archived';
        category: DreamCategory;
        notes: string;
        imageUrl: string;
        boardOrder: number;
        milestones: CheckItem[];
      }>
    ) => {
      if (!auth.currentUser) return;
      const prevGoal = goals.find((g) => g.id === goalId);
      setGoals((prev) => prev.map((g) => (g.id === goalId ? { ...g, ...updates } : g)));
      await updateUserGoalDetails(auth.currentUser.uid, goalId, updates);

      // Award XP for newly completed milestones (+30 XP each)
      if (updates.milestones && prevGoal) {
        const prevDoneCount = (prevGoal.milestones || []).filter((m) => m.done).length;
        const nextDoneCount = updates.milestones.filter((m) => m.done).length;
        if (nextDoneCount > prevDoneCount) {
          const gained = (nextDoneCount - prevDoneCount) * 30;
          void awardLifeXp(gained, 'Goal Milestone');
          notify(`Milestone reached (+${gained} XP)`, prevGoal.title, 'success');
        }
      }

      if (updates.status === 'completed' && prevGoal?.status !== 'completed') {
        void awardLifeXp(100, 'Dream Achieved');
        triggerWow('Dream Achieved! +100 XP', prevGoal?.title);
      }
    },
    [goals, awardLifeXp, triggerWow, notify]
  );

  const setGoalProgress = useCallback(
    async (goalId: string, progress: number, status: 'active' | 'completed' | 'archived') => {
      if (!auth.currentUser) return;
      const prevGoal = goals.find((g) => g.id === goalId);
      await updateUserGoalProgress(auth.currentUser.uid, goalId, progress, status);
      setGoals((prev) =>
        prev.map((g) => (g.id === goalId ? { ...g, progress, status } : g))
      );
      if (status === 'completed' && prevGoal?.status !== 'completed') {
        void awardLifeXp(100, 'Goal Completed');
        triggerWow('Goal Completed! +100 XP', prevGoal?.title);
      }
    },
    [goals, awardLifeXp, triggerWow]
  );

  const removeGoal = useCallback(
    async (goalId: string) => {
      if (!auth.currentUser) return;
      await deleteUserGoal(auth.currentUser.uid, goalId);
      setGoals((prev) => prev.filter((g) => g.id !== goalId));
      notify('Goal removed', undefined, 'info');
    },
    [notify]
  );

  const addHabit = useCallback(
    async (input: { title: string; cadence?: 'daily' | 'weekdays' | 'weekly' }) => {
      if (!auth.currentUser) return;
      const created = await createUserHabit(auth.currentUser.uid, input);
      setHabits((prev) => [created, ...prev]);
      notify('Habit added', created.title, 'success');
    },
    [notify]
  );

  const toggleHabit = useCallback(
    async (habit: UserHabit) => {
      if (!auth.currentUser) return;
      const nextCompleted = !habit.completedToday;
      const nextStreak = nextCompleted ? habit.streak + 1 : Math.max(0, habit.streak - 1);
      await toggleUserHabitToday(auth.currentUser.uid, habit.id, nextCompleted, nextStreak);
      setHabits((prev) =>
        prev.map((h) =>
          h.id === habit.id
            ? { ...h, completedToday: nextCompleted, streak: nextStreak }
            : h
        )
      );
      if (nextCompleted) {
        triggerWow();
      }
    },
    [triggerWow]
  );

  const removeHabit = useCallback(
    async (habitId: string) => {
      if (!auth.currentUser) return;
      await deleteUserHabit(auth.currentUser.uid, habitId);
      setHabits((prev) => prev.filter((h) => h.id !== habitId));
      notify('Habit removed', undefined, 'info');
    },
    [notify]
  );

  const refreshHabits = useCallback(async () => {
    if (!auth.currentUser) return;
    const fresh = await listUserHabits(auth.currentUser.uid);
    setHabits(fresh);
  }, []);

  const patchHabitLocal = useCallback((habitId: string, updates: Partial<UserHabit>) => {
    setHabits((prev) => prev.map((h) => (h.id === habitId ? { ...h, ...updates } : h)));
  }, []);

  const patchLifeXpLocal = useCallback((nextXp: number) => {
    setProfile((prev) => (prev ? { ...prev, lifeXp: Math.max(0, nextXp) } : prev));
  }, []);

  const deleteAccount = useCallback(async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) return;
    await deleteAllUserData(currentUser.uid);
    await deleteUser(currentUser);
    setProfile(null);
    setGoals([]);
    setHabits([]);
    notify('Account deleted', 'All personal records under your account have been removed.', 'info');
  }, [notify]);

  const value = useMemo<AuthContextValue>(
    () => ({
      authReady,
      user,
      profile,
      profileLoading,
      goals,
      habits,
      emailVerificationPending,
      signInWithGoogle,
      registerWithEmail,
      loginWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      updateAccountEmail,
      updateAccountPassword,
      completeOnboarding,
      saveProfileChanges,
      switchUniverseAndPersist,
      updateThemeTogglesAndPersist,
      addGoal,
      editGoal,
      setGoalProgress,
      removeGoal,
      addHabit,
      toggleHabit,
      removeHabit,
      refreshHabits,
      patchHabitLocal,
      patchLifeXpLocal,
      awardLifeXp,
      claimMissionReward,
      toggleEquippedDecoration,
      deleteAccount,
    }),
    [
      authReady,
      user,
      profile,
      profileLoading,
      goals,
      habits,
      emailVerificationPending,
      signInWithGoogle,
      registerWithEmail,
      loginWithEmail,
      sendPasswordReset,
      resendVerificationEmail,
      refreshVerificationStatus,
      logout,
      updateAccountEmail,
      updateAccountPassword,
      completeOnboarding,
      saveProfileChanges,
      switchUniverseAndPersist,
      updateThemeTogglesAndPersist,
      addGoal,
      editGoal,
      setGoalProgress,
      removeGoal,
      addHabit,
      toggleHabit,
      removeHabit,
      refreshHabits,
      patchHabitLocal,
      patchLifeXpLocal,
      awardLifeXp,
      claimMissionReward,
      toggleEquippedDecoration,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
