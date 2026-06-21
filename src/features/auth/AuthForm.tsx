import { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Screen, Subtitle, TextField, Title } from '@/components/ui';
import { ensureFamily, signIn, signUp } from '@/features/auth/api';
import { colors, fontSize, spacing } from '@/theme/tokens';

export function AuthForm({ mode }: { mode: 'in' | 'up' }) {
  const { t } = useTranslation();
  const router = useRouter();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const isSignUp = mode === 'up';

  async function submit() {
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      if (isSignUp) {
        const data = await signUp(email.trim(), password);
        if (!data.session) {
          // Email confirmation is enabled on the project.
          Alert.alert(t('common.appName'), 'נשלח אליכם מייל אישור. אשרו אותו ואז התחברו.');
          router.replace('/(auth)/sign-in');
          return;
        }
        await ensureFamily(name.trim());
      } else {
        await signIn(email.trim(), password);
        await ensureFamily(name.trim());
      }
      router.replace('/(parent)/dashboard');
    } catch (e: any) {
      const msg = String(e?.message ?? '');
      const friendly = /invalid login/i.test(msg) ? t('auth.errorInvalid') : t('auth.errorGeneric');
      Alert.alert(t('common.appName'), friendly);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen center>
      <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
        <Text style={{ fontSize: 56, textAlign: 'center' }}>🐧</Text>
        <Title>{isSignUp ? t('auth.signUpTitle') : t('auth.signInTitle')}</Title>
        <Subtitle>{t('boot.tagline')}</Subtitle>
      </View>

      {isSignUp ? (
        <TextField
          label="שם ההורה"
          value={name}
          onChangeText={setName}
          placeholder="שם ההורה"
          autoCapitalize="words"
        />
      ) : null}

      <TextField
        label={t('auth.email')}
        value={email}
        onChangeText={setEmail}
        placeholder="name@email.com"
        autoCapitalize="none"
        keyboardType="email-address"
        autoCorrect={false}
      />
      <TextField
        label={t('auth.password')}
        value={password}
        onChangeText={setPassword}
        placeholder="••••••"
        secureTextEntry
      />

      <View style={{ marginTop: spacing.md, gap: spacing.md }}>
        <Button
          label={isSignUp ? t('auth.signUp') : t('auth.signIn')}
          onPress={submit}
          loading={loading}
        />
        <Pressable onPress={() => router.replace(isSignUp ? '/(auth)/sign-in' : '/(auth)/sign-up')}>
          <Text style={{ textAlign: 'center', color: colors.primary, fontSize: fontSize.sm }}>
            {isSignUp ? t('auth.toSignIn') : t('auth.toSignUp')}
          </Text>
        </Pressable>
      </View>
    </Screen>
  );
}
