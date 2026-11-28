export type LessonId = "history" | "transactions" | "accounts" | "staking" | "anchor";
export type LessonStep = { name: string; heading: string; caption: string; takeaway: string };
export type LearningTopic = {
  id: LessonId;
  title: string;
  shortTitle: string;
  category: string;
  description: string;
  duration: string;
  color: string;
  steps: LessonStep[];
  concepts: [string, string];
  question: string;
  sideQuestion: string;
  sideConcept: string;
  options: string[];
  explanation: string;
};

export const CONCEPTS: Record<string, { description: string; analogy: string }> = {
  "Proof of History": {
    description:
      "Proof of History is a sequential cryptographic hash chain. Each output becomes the next input, giving Solana a verifiable record of ordering and elapsed computation. It is a clock mechanism, not consensus on its own.",
    analogy:
      "Like a numbered receipt roll: you can prove the order of the receipts without asking everyone what time it was.",
  },
  "PoH vs. consensus": {
    description:
      "Proof of History helps establish the sequence of events. Solana’s stake-weighted consensus uses validator votes to agree on the chain. A shared clock makes coordination easier; it does not decide which chain is valid by itself.",
    analogy:
      "A clock tells the orchestra when to play. It doesn’t decide which music everyone agrees to perform.",
  },
  "Sequential hashing": {
    description:
      "To compute a hash in the PoH chain, you need the previous result. You cannot simply skip ahead to an arbitrary future output. Verifiers can divide an existing sequence into segments and check those segments in parallel.",
    analogy:
      "You have to build a necklace one link at a time, but several people can inspect different finished sections.",
  },
  "Transaction signature": {
    description:
      "A wallet signs a transaction message with its private key. Validators verify the signature using the public key. The signature proves authorization without exposing the private key.",
    analogy:
      "A tamper-evident seal that says “I approved exactly this message.” Your secret key never leaves your wallet.",
  },
  Finality: {
    description:
      "Processed means a node has executed a transaction in a block. Confirmed means a supermajority of stake has voted for that block. Finalized means the block has reached the maximum vote lockout after further confirmed blocks build on it.",
    analogy:
      "Seen, agreed on, then firmly settled. They’re different levels of confidence, not interchangeable labels.",
  },
  Accounts: {
    description:
      "Solana stores state in accounts. Each account has an address, a lamport balance, an owner program, and data. Programs execute instructions and may modify the data of accounts they own, subject to runtime rules.",
    analogy:
      "Programs are the workers. Accounts are the labeled filing cabinets holding their state.",
  },
  PDA: {
    description:
      "A Program Derived Address is deterministically computed from seeds, a bump, and a program ID. It has no private key. The deriving program can authorize signed cross-program calls for it. A PDA’s address derivation and an account’s owner are separate concepts.",
    analogy:
      "A predictable locker address, with authorization controlled by a program instead of a person’s private key.",
  },
  Rent: {
    description:
      "Accounts need a minimum lamport balance to be rent-exempt. This balance depends on the account’s data size. It keeps the account available without ongoing rent collection and can generally be reclaimed when the account is closed.",
    analogy: "Think of it as a refundable storage deposit for your data’s home.",
  },
  "Stake-weighted votes": {
    description:
      "Validator votes are weighted by active stake, not by the number of validator machines. Delegating SOL contributes stake to a validator’s voting weight without giving that validator custody of your tokens.",
    analogy: "Count the weight behind each vote, not just the hands in the room.",
  },
  Delegation: {
    description:
      "Delegation assigns the voting weight of a stake account to a validator. You retain control of the stake account. Activation and deactivation follow epoch-based rules, so staking and unstaking are not instant.",
    analogy: "You lend your voice to a representative, not the keys to your wallet.",
  },
};

export const TOPICS: LearningTopic[] = [
  {
    id: "history",
    title: "Proof of History: Solana’s Verifiable Clock",
    shortTitle: "Proof of History",
    category: "HOW SOLANA WORKS",
    description: "See how a chain of hashes turns time into something everyone can verify.",
    duration: "5 min",
    color: "purple",
    concepts: ["Proof of History", "Sequential hashing"],
    sideQuestion: "So, is Proof of History the consensus?",
    sideConcept: "PoH vs. consensus",
    question: "What does Proof of History provide?",
    options: [
      "A vote from every validator",
      "A verifiable ordering of events",
      "A guarantee of finality",
    ],
    explanation:
      "PoH gives events a verifiable order. Validators still need stake-weighted consensus to agree on the chain.",
    steps: [
      {
        name: "The coordination problem",
        heading: "What if everyone shared a clock?",
        caption:
          "Imagine thousands of computers trying to agree on what happened first. Asking everyone for the time is slow. Solana takes a different approach: a clock you can actually verify.",
        takeaway: "A shared sense of order means less back-and-forth between validators.",
      },
      {
        name: "One hash at a time",
        heading: "The next tick needs the last.",
        caption:
          "We take a value and hash it. Then we hash the result. Again, and again. Each calculation depends on the last, so this sequence must be produced one step at a time.",
        takeaway: "Previous output → next input. There’s no skipping ahead.",
      },
      {
        name: "Place an event in time",
        heading: "Give an event its place in history.",
        caption:
          "Now mix a transaction into the sequence. Its position is recorded between hashes. We can prove it appeared after one point and before another, without trusting someone’s wall clock. Try adding an event.",
        takeaway: "An event’s position in the sequence is a cryptographic record of its order.",
      },
      {
        name: "Verify the sequence",
        heading: "Don’t trust the clock. Check it.",
        caption:
          "Other validators can recompute the sequence to check it. Producing the chain is sequential, but checking completed segments can happen in parallel. That makes verification efficient.",
        takeaway: "Sequential to produce. Existing segments can be verified in parallel.",
      },
      {
        name: "Clock, not consensus",
        heading: "Knowing when isn’t agreeing what.",
        caption:
          "Here’s the important distinction: Proof of History isn’t consensus. It supplies ordering. Validators use stake-weighted votes to agree on the chain. Clock plus consensus, working together.",
        takeaway: "PoH orders events. Consensus establishes agreement about the chain.",
      },
      {
        name: "The big picture",
        heading: "Less coordination. More possibility.",
        caption:
          "That’s the idea: an independently verifiable sequence helps validators coordinate. No magic timestamps, and no skipping consensus. Just a clever way to make order easier to establish.",
        takeaway: "You now know why Solana’s clock matters — and what it doesn’t do.",
      },
    ],
  },
  {
    id: "transactions",
    title: "From Wallet to Finality: A Transaction’s Journey",
    shortTitle: "Transaction lifecycle",
    category: "FOLLOW THE NETWORK",
    description: "Follow a signed transaction from your wallet to an agreed-on block.",
    duration: "6 min",
    color: "green",
    concepts: ["Transaction signature", "Finality"],
    sideQuestion: "Are confirmed and finalized the same?",
    sideConcept: "Finality",
    question: "What does your wallet’s signature prove?",
    options: [
      "The transaction is finalized",
      "You authorized this exact message",
      "The network fee has been refunded",
    ],
    explanation:
      "The signature authorizes the message. Execution, voting, and finality happen later.",
    steps: [
      {
        name: "Compose",
        heading: "Every journey starts with intent.",
        caption:
          "Let’s follow a simple SOL transfer. Your wallet builds a message with the instructions, the accounts involved, and a recent blockhash. Nothing has moved yet.",
        takeaway: "A transaction packages instructions and the accounts those instructions need.",
      },
      {
        name: "Sign",
        heading: "Your approval. Not your secret.",
        caption:
          "Your wallet signs the message using your private key. The network can verify that signature with your public key. Your private key stays private.",
        takeaway: "A valid signature proves authorization, not successful execution.",
      },
      {
        name: "Send to the leader",
        heading: "Off to the current leader.",
        caption:
          "The signed transaction travels through network infrastructure toward a scheduled leader. The leader gathers transactions for its slot. Sending is not a guarantee of inclusion.",
        takeaway: "A leader is scheduled to produce entries and blocks during its slots.",
      },
      {
        name: "Execute",
        heading: "Instructions become state changes.",
        caption:
          "Validators check signatures and account rules, then execute the instructions. Independent transactions can run in parallel when their account access doesn’t conflict. Our transfer updates two balances.",
        takeaway:
          "Execution changes account state. Conflicting writable accounts limit parallelism.",
      },
      {
        name: "Confirm",
        heading: "The network weighs in.",
        caption:
          "Validators replay the block and vote. When a supermajority of stake has voted for a block, it reaches the confirmed commitment level. Those votes are weighted by stake.",
        takeaway: "Confirmed means a supermajority of stake has voted for the block.",
      },
      {
        name: "Finalize",
        heading: "From included to firmly settled.",
        caption:
          "As additional voted-on blocks build on the chain, vote lockouts deepen. Finalized is a stronger commitment than confirmed. An animation is fast; real network timing and outcomes vary.",
        takeaway: "Processed → confirmed → finalized: increasing levels of commitment.",
      },
    ],
  },
  {
    id: "accounts",
    title: "Accounts & PDAs: Where Solana Keeps Its State",
    shortTitle: "Accounts & PDAs",
    category: "THE MENTAL MODELS",
    description: "Open up an account and discover where balances, ownership, and data live.",
    duration: "6 min",
    color: "blue",
    concepts: ["Accounts", "PDA"],
    sideQuestion: "Does a PDA have a private key?",
    sideConcept: "PDA",
    question: "Where does a Solana program’s mutable state live?",
    options: ["Inside its executable code", "In accounts", "Only in the user’s wallet"],
    explanation:
      "Programs contain executable logic. Accounts hold state, including balances, ownership metadata, and data.",
    steps: [
      {
        name: "Separate logic and state",
        heading: "The program isn’t the filing cabinet.",
        caption:
          "In Solana, programs are executable logic. Their mutable state lives in separate accounts. Think of programs as workers and accounts as the filing cabinets they work with.",
        takeaway: "Programs execute logic. Accounts store state.",
      },
      {
        name: "Look inside an account",
        heading: "More than a wallet balance.",
        caption:
          "An account has an address, lamports, an owner, and data. A wallet is one familiar use, but accounts can represent game scores, token holdings, or app configuration. Tap an account to inspect it.",
        takeaway: "Address + lamports + owner + data: the building blocks of account state.",
      },
      {
        name: "Understand ownership",
        heading: "Ownership means rules, not possession.",
        caption:
          "An account’s owner is a program. The runtime restricts who may change account data and debit lamports. Your wallet key authorizes actions; account ownership is a separate program-level concept.",
        takeaway: "The owner field identifies the program responsible for an account’s data.",
      },
      {
        name: "Pay for storage",
        heading: "Your data needs a home.",
        caption:
          "Storing data requires a rent-exempt lamport balance. More data means a larger minimum balance. Close an eligible account and that balance can generally be reclaimed.",
        takeaway: "Rent exemption is a minimum balance tied to storage size.",
      },
      {
        name: "Derive an address",
        heading: "An address without a private key.",
        caption:
          "A PDA is calculated from seeds, a bump, and a program ID. It has no private key. The deriving program can sign cross-program calls for it. Address derivation and account ownership are distinct.",
        takeaway: "Seeds + program ID + bump → a predictable address, with no private key.",
      },
      {
        name: "Connect the pieces",
        heading: "A mental model you can build on.",
        caption:
          "Instructions describe actions, programs perform them, and accounts hold the state. PDAs give programs deterministic addresses and a way to authorize calls. That’s the foundation behind much of Solana.",
        takeaway: "Instructions are the verbs. Programs are the workers. Accounts hold the state.",
      },
    ],
  },
  {
    id: "staking",
    title: "Staking & Consensus: How the Network Agrees",
    shortTitle: "Staking & consensus",
    category: "SECURING THE NETWORK",
    description: "Watch delegation turn into voting weight — and see why stake matters.",
    duration: "5 min",
    color: "amber",
    concepts: ["Delegation", "Stake-weighted votes"],
    sideQuestion: "Does a validator take custody of my SOL?",
    sideConcept: "Delegation",
    question: "What determines a validator’s consensus voting weight?",
    options: ["How many machines it runs", "Its active stake", "Its wallet’s age"],
    explanation:
      "Consensus voting weight is based on active stake. It isn’t one machine, one vote.",
    steps: [
      {
        name: "Meet the validators",
        heading: "Many computers. One shared history.",
        caption:
          "Validators execute transactions, replay blocks, and vote on the chain. Running more computers doesn’t automatically buy more consensus votes. Solana weights votes by stake.",
        takeaway: "Solana consensus is stake-weighted, not one machine, one vote.",
      },
      {
        name: "Delegate SOL",
        heading: "Lend your weight. Keep your keys.",
        caption:
          "Delegating SOL assigns a stake account’s voting weight to a validator. You retain control of the stake account. Try delegating in our little model to see the weights change.",
        takeaway:
          "Delegation contributes voting weight without transferring token custody to the validator.",
      },
      {
        name: "Weight the votes",
        heading: "The weight behind each vote.",
        caption:
          "These three validators have different amounts of active stake. Their percentages add up to the total represented in our simplified model. Change the delegation and their relative weights change.",
        takeaway: "Voting weight is a validator’s active stake divided by total active stake.",
      },
      {
        name: "Reach supermajority",
        heading: "Count the stake, not the heads.",
        caption:
          "Consensus relies on supermajority stake thresholds. Two small validators may have less weight than one large validator. In this illustration, watch the participating stake accumulate as votes arrive.",
        takeaway:
          "A supermajority requires more than two-thirds of stake, not two-thirds of validator machines.",
      },
      {
        name: "Activation takes time",
        heading: "Staking doesn’t switch on instantly.",
        caption:
          "Real stake follows epoch-based activation and deactivation rules. Our controls update instantly to explain the math, not to simulate real staking timing or rewards.",
        takeaway: "This is an educational model. Actual activation, rewards, and timing vary.",
      },
      {
        name: "See the trade-offs",
        heading: "Your choice shapes the network.",
        caption:
          "Validator performance, commission, and stake distribution all matter when evaluating delegation. Spreading stake can support decentralization. That’s a network concept, not a promise of returns.",
        takeaway:
          "Stake distribution affects voting concentration and the network’s decentralization.",
      },
    ],
  },
  {
    id: "anchor",
    title: "Your First Solana Program: A Counter in Anchor",
    shortTitle: "Build with Anchor",
    category: "HANDS-ON DEVELOPMENT",
    description: "Build a real counter program, one instruction and one “aha” at a time.",
    duration: "12 min",
    color: "purple",
    steps: [],
    concepts: ["Rent", "PDA"],
    sideQuestion: "Wait, what’s a discriminator?",
    sideConcept: "Accounts",
    question: "Our counter stores a single u64. What value goes in space = __?",
    options: ["8 bytes", "16 bytes", "32 bytes"],
    explanation: "8 bytes for Anchor’s discriminator + 8 bytes for the u64 count = 16 bytes.",
  },
];

export function topicFromPrompt(prompt: string): LessonId {
  if (/contract|anchor|code|program|build/i.test(prompt) && !/pda/i.test(prompt)) return "anchor";
  if (/pda|account|rent/i.test(prompt)) return "accounts";
  if (/stake|staking|validator|consensus|delegat/i.test(prompt)) return "staking";
  if (/transaction|wallet|transfer|final/i.test(prompt)) return "transactions";
  return "history";
}
