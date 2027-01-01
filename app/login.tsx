import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft, ShieldCheck } from 'lucide-react-native';

import { ScreenShell } from '../src/components/ScreenShell';
import { Badge, Button, Card, InputField, SegmentedTabs } from '../src/components/ui';
import { useApp } from '../src/store/AppContext';

export default function LoginScreen() {
  const { colors, supabaseReady, signInLocal, signInSupabase, signUpSupabase } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async () => {
    setFeedback('');
    if (!supabaseReady) {
      signInLocal(email || 'student@personal.local', fullName || undefined);
      router.replace('/' as never);
      return;
    }

    if (mode === 'signin') {
      const res = await signInSupabase(email.trim(), password);
      if (!res.ok) setFeedback(res.error ?? 'Sign-in failed');
      else router.replace('/' as never);
    } else {
      const res = await signUpSupabase(email.trim(), password, fullName.trim() || 'Student');
      if (!res.ok) setFeedback(res.error ?? 'Sign-up failed');
      else setFeedback('Account created. Check your email if confirmation is enabled.');
    }
  };

  return (
    <ScreenShell
      title="Student Account"
      subtitle="No college SSO, no faculty access, no institutional oversight"
      right={
        <Button
          size="sm"
          variant="secondary"
          label="Back"
          icon={<ArrowLeft size={14} color={colors.text} />}
          onPress={() => router.back()}
        />
      }
    >
      <Card style={{ maxWidth: 460 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <ShieldCheck size={20} color={colors.primary} />
          <Badge label={supabaseReady ? 'SUPABASE AUTH ENABLED' : 'LOCAL-FIRST PRIVATE MODE'} tone={supabaseReady ? 'present' : 'info'} />
        </View>

        <SegmentedTabs
          value={mode}
          onChange={setMode}
          options={[
            { value: 'signin', label: 'Sign In' },
            { value: 'signup', label: 'Create Account' },
          ]}
        />
        <View style={{ height: 14 }} />

        {mode === 'signup' ? (
          <InputField label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Your name" />
        ) : null}
        <InputField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="you@example.com" />
        {supabaseReady ? (
          <InputField label="Password" value={password} onChangeText={setPassword} secureTextEntry placeholder="Minimum 6 characters" />
        ) : (
          <Text style={{ fontSize: 12, color: colors.textMuted, marginBottom: 12 }}>
            Supabase keys are not set in `.env`, so AttendIt runs privately in persistent local
            storage. Configure `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` to
            enable cloud sync & authentication.
          </Text>
        )}

        {feedback ? (
          <Text style={{ fontSize: 12.5, color: colors.warning, marginBottom: 10 }}>{feedback}</Text>
        ) : null}

        <Button
          label={
            supabaseReady
              ? mode === 'signin'
                ? 'Sign In to Cloud Sync'
                : 'Create Student Account'
              : 'Continue in Private Local Mode'
          }
          onPress={handleSubmit}
        />
      </Card>
    </ScreenShell>
  );
}
