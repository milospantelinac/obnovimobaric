import { expect } from '@playwright/test';

const MAIL_URL = process.env.E2E_MAIL_URL ?? 'http://localhost:8026';

interface Message {
  ID: string;
  Subject: string;
}

async function read<T>(path: string): Promise<T> {
  const response = await fetch(`${MAIL_URL}/api/v1/${path}`);
  if (!response.ok) throw new Error(`The mailbox answered ${response.status} for ${path}.`);
  return (await response.json()) as T;
}

/** The text of the newest message for somebody, as soon as one with this subject arrives. */
export async function messageFor(email: string, subject: RegExp): Promise<string> {
  let id = '';
  await expect
    .poll(
      async () => {
        const query = encodeURIComponent(`to:"${email}"`);
        const { messages } = await read<{ messages: Message[] }>(`search?query=${query}`);
        id = messages.find((message) => subject.test(message.Subject))?.ID ?? '';
        return id;
      },
      { message: `a message for ${email} about ${subject}`, timeout: 30_000 },
    )
    .not.toBe('');
  return (await read<{ Text: string }>(`message/${id}`)).Text;
}

/** The link in a message that leads to one page of the site. */
export async function linkFor(email: string, subject: RegExp, path: RegExp): Promise<string> {
  const text = await messageFor(email, subject);
  const link = text.match(/https?:\/\/\S+/g)?.find((url) => path.test(new URL(url).pathname));
  if (!link) throw new Error(`The message "${subject}" has no link to ${path}.`);
  const { pathname, hash } = new URL(link);
  return pathname + hash;
}
