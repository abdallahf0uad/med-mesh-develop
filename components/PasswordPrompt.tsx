import { Fonts } from '../constants/Fonts';
import React, { useEffect, useState } from 'react';
import { ActionIcon } from './ActionIcon';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

/** Return `null`/nothing on success, or an error message to show inline. */
type SubmitResult = string | null | void;

interface PasswordPromptProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (password: string) => SubmitResult | Promise<SubmitResult>;
  title?: string;
  subtitle?: string;
  /** Minimum length checked before calling onSubmit (login: 1, signup: 8). */
  minLength?: number;
  submitLabel?: string;
}

export default function PasswordPrompt({
  visible,
  onClose,
  onSubmit,
  title = 'Enter Password',
  subtitle,
  minLength = 1,
  submitLabel = 'Submit',
}: PasswordPromptProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Never keep a password (or an old error) around between openings.
  useEffect(() => {
    if (!visible) {
      setPassword('');
      setError(null);
      setSubmitting(false);
    }
  }, [visible]);

  const handleSubmit = async () => {
    if (submitting) return;

    if (!password) {
      setError('Password cannot be empty.');
      return;
    }
    if (minLength > 1 && password.length < minLength) {
      setError(`Password must be at least ${minLength} characters.`);
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const message = await onSubmit(password);
      if (typeof message === 'string' && message) {
        setError(message);
        return;
      }

      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setPassword('');
    setError(null);
    onClose();
  };

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={handleClose}>
      <View style={styles.container}>
        <View style={styles.prompt}>
          <Text style={styles.header}>{title}</Text>
          {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
          <TextInput
            style={styles.input}
            placeholder="Password"
            secureTextEntry
            value={password}
            onChangeText={(value) => {
              setPassword(value);
              if (error) setError(null);
            }}
            autoComplete="off"
            autoCorrect={false}
            autoCapitalize="none"
            editable={!submitting}
            onSubmitEditing={handleSubmit}
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity
            style={[styles.button, submitting && styles.buttonDisabled]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.buttonText}>{submitLabel}</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.backButton} onPress={handleClose} disabled={submitting}>
            <ActionIcon name="back" size={16} color="#ffffff" style={{ marginRight: 8 }} />
            <Text style={styles.backButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  prompt: {
    width: '80%',
    padding: 20,
    backgroundColor: '#fff',
    borderRadius: 10,
    alignItems: 'center',
  },
  header: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 20,
    color: '#12343B',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 16,
    color: '#5A7378',
    textAlign: 'center',
    marginBottom: 20,
    fontFamily: Fonts.system,
  },
  input: {
    width: '100%',
    padding: 10,
    borderWidth: 1,
    borderColor: '#D6E6E8',
    borderRadius: 8,
    marginBottom: 12,
    color: '#12343B',
  },
  error: {
    width: '100%',
    color: '#D64545',
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#0F8B8D',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 8,
    marginVertical: 10,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  backButton: {
    backgroundColor: '#5A7378',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 8,
    marginTop: 10,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
