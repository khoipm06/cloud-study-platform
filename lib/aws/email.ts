import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";

let client: SESv2Client | undefined;

export async function sendEmail(message: {
  from: string;
  to: string;
  subject: string;
  text: string;
}) {
  client ??= new SESv2Client({ maxAttempts: 1 });
  await client.send(
    new SendEmailCommand({
      FromEmailAddress: message.from,
      Destination: { ToAddresses: [message.to] },
      Content: {
        Simple: {
          Subject: { Charset: "UTF-8", Data: message.subject },
          Body: { Text: { Charset: "UTF-8", Data: message.text } },
        },
      },
    }),
    { abortSignal: AbortSignal.timeout(8000) },
  );
}
