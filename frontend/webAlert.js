// React Native's Alert.alert does nothing in a web browser, so on web every message
// in this app (errors, "saved", "passwords do not match") was silent. This makes
// Alert.alert use the browser's own dialogs on web. Phones are not affected.
import { Alert, Platform } from 'react-native';

if (Platform.OS === 'web' && typeof window !== 'undefined') {
  Alert.alert = (title, message, buttons) => {
    const text = [title, message].filter(Boolean).join('\n\n');
    const choices = buttons || [];

    if (choices.length > 1) {
      // Two or more buttons: OK runs the non-cancel button, Cancel runs the cancel one
      const confirmed = window.confirm(text);
      const chosen = confirmed
        ? choices.find((b) => b.style !== 'cancel') || choices[choices.length - 1]
        : choices.find((b) => b.style === 'cancel');
      chosen?.onPress?.();
    } else {
      window.alert(text);
      choices[0]?.onPress?.();
    }
  };
}
