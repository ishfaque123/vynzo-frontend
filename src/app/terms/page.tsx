const SITE_URL = 'https://www.frianzo.online';

export const metadata = {
  title: 'Terms of Service',
  description: 'Read the Frianzo Terms of Service covering account use, content rules, safety, account termination and service changes.',
  alternates: { canonical: '/terms' },
  openGraph: {
    type: 'website',
    url: `${SITE_URL}/terms`,
    title: 'Terms of Service | Frianzo',
    description: 'Read the Frianzo Terms of Service covering account use, content rules, safety, account termination and service changes.',
    siteName: 'Frianzo',
    images: [{ url: '/logo.png', alt: 'Frianzo logo' }],
  },
  twitter: {
    card: 'summary',
    title: 'Terms of Service | Frianzo',
    description: 'Read the Frianzo Terms of Service covering account use, content rules, safety, account termination and service changes.',
    images: ['/logo.png'],
  },
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-10 text-slate-700">
      <h1 className="mb-4 text-2xl font-bold">Terms of Service</h1>
      <p className="mb-4 text-sm text-slate-500">Last updated: November 10, 2026</p>

      <p className="mb-4">By using Frianzo, you agree to these Terms of Service. Please read them carefully.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Using Our Service</h2>
      <p className="mb-4">You must be at least 13 years old to use Frianzo. You are responsible for the content you post and your conduct on the platform. To create an account you can register with your email address or with Google, pick a unique username, and set up your profile. Everything runs in the browser on phone or desktop, and our Android app wraps the same experience.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">What You Can Do on Frianzo</h2>
      <p className="mb-4">Frianzo brings together posts, photos, short-form video (reels), stories, profiles, comments, reactions, and real-time messaging in one free service. You can share everyday moments, discover creators, follow profiles, join conversations, and message friends privately.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Your Content</h2>
      <p className="mb-4">You keep ownership of the content you post. To run the service, you give Frianzo permission to display and distribute what you publish within Frianzo, according to your visibility settings: content you publish intentionally may be visible to other users, while posts on a private profile are hidden from people who do not follow you. You can edit the text of your posts or delete them entirely; deleting a post also removes its comments and reactions.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Prohibited Content</h2>
      <p className="mb-4">You may not post, share, or send content that is illegal under the laws of Pakistan or any other applicable law, or that: harasses, bullies, threatens, or stalks another person; is hate speech or discriminates against people because of their race, religion, gender, nationality, disability, or any other protected characteristic; is sexually explicit, pornographic, or non-consensual intimate imagery; is child sexual abuse material (CSAM) or anything that sexually exploits, abuses, or endangers children — this is prohibited with zero tolerance, and is reported to the authorities (see our Child Safety page); depicts graphic violence or gore; encourages or promotes self-harm or suicide; is misinformation or deliberately deceptive content, including fake news, scams, and misleading claims about earning money; is spam, including bulk unsolicited messages, follow-back bait, and engagement farming; impersonates another person, brand, or organisation; infringes copyright or other intellectual property rights, or shares content you do not own or do not have permission to share; or violates the privacy or other rights of others. We may remove content or suspend accounts that violate these rules.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Safety and Moderation</h2>
      <p className="mb-4">Frianzo provides tools to block and report users or content that violates our guidelines, on every profile and post. Our team reviews reports against these Terms and our Child Safety policy. Content that breaks the Community Guidelines can be removed, and repeat violations can restrict an account. If you believe a decision was a mistake, contact us through the Contact page with your username and we will review it.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Referrals and Verification</h2>
      <p className="mb-4">Every Frianzo account has a personal referral link. When a friend signs up through your link and becomes an active user, it counts toward your referrals. Referrals do not earn cash by themselves; reaching 25 referrals unlocks monetization eligibility in the app. The blue tick is a verification badge for genuine, established accounts with a complete profile, real followers, real posts and a clean record; it is not available to brand-new accounts. There are two routes to verification: a free route for accounts that meet the eligibility criteria, reviewed by our team, and a paid route at Rs 400 per month with the first month free, paid through PayFast on the verification page in Settings. Refund terms for the paid route are in our Refund Policy.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Earning From Views (Monetization)</h2>
      <p className="mb-4">Frianzo operates a creator monetization program. The eligibility requirements and earning rules in force are shown inside the app on the Monetization page and form part of these Terms. Creators whose monetization application is approved by our team earn from views of their own posts and reels. Earning is for views of your content only — never for viewing, clicking, or interacting with advertisements, and viewing ads does not earn anything. Earnings are paid once an approved creator’s balance reaches $25. Earnings are not guaranteed and depend on genuine views of your content; fake views, bots, and attempts to game view counts will lead to removal from the program and may lead to account suspension.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Account Termination</h2>
      <p className="mb-4">We reserve the right to suspend or terminate accounts that violate these terms or applicable laws.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Account and Data Deletion</h2>
      <p className="mb-4">You can delete your account from Settings. This permanently removes your profile, posts, and messages, and cannot be undone. If you want your personal information reviewed for deletion, you may contact us at support@frianzo.online.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Changes to These Terms</h2>
      <p className="mb-4">We may update these terms from time to time. Continued use of the service means you accept the updated terms.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Copyright and Takedown</h2>
      <p className="mb-4">Do not post content you do not own or do not have permission to share. If you believe content on Frianzo infringes your copyright, email support@frianzo.online with: (1) a description of the work, (2) a link to the Frianzo post or reel, (3) your name and contact details, and (4) a statement that you believe in good faith the use is not authorised. We will review the report and remove content that infringes copyright, and may suspend repeat infringers. If you believe content was removed by mistake, reply to the same email with your reasons and we will review it.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Advertising</h2>
      <p className="mb-4">Frianzo may display advertisements through advertising services. On the website, Google AdSense may be used. In the mobile app, advertisements are currently provided by Adsterra. Google AdMob is not currently used in the mobile app; after approval, Frianzo may display advertisements via Google AdMob. AdMob may collect device information, advertising identifiers, and usage data to serve personalised or non-personalised ads. You can manage your ad preferences through your device settings. Frianzo is not responsible for the content of third-party ads.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Governing Law</h2>
      <p className="mb-4">These Terms are governed by the laws of Pakistan. Any dispute arising out of or relating to these Terms or your use of Frianzo shall be subject to the jurisdiction of the courts of Sindh, Pakistan.</p>

      <h2 className="mt-6 mb-2 text-lg font-semibold">Contact Us</h2>
      <p className="mb-4">If you have questions about these Terms, please email Ishfaque Ahmed at support@frianzo.online or visit our Contact page. We aim to reply within 2 business days.</p>
    </div>
  );
}
