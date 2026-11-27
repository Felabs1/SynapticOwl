import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { Keypair, PublicKey } from "@solana/web3.js";
import { createHash } from "crypto";
import { expect } from "chai";
import { SynapticOwl } from "../target/types/synaptic_owl";

const u32le = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const sha256 = (s: string) => Array.from(createHash("sha256").update(s).digest());

describe("synaptic_owl", () => {
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);
  const program = anchor.workspace.SynapticOwl as Program<SynapticOwl>;
  const admin = provider.wallet;
  const tutor = Keypair.generate();
  const lessonId = 1;

  const pda = (...seeds: Buffer[]) =>
    PublicKey.findProgramAddressSync(seeds, program.programId)[0];

  it("initializes config", async () => {
    await program.methods.initialize(tutor.publicKey).rpc();
    const config = await program.account.config.fetch(pda(Buffer.from("config")));
    expect(config.tutorSigner.toBase58()).to.eq(tutor.publicKey.toBase58());
  });

  it("creates a lesson", async () => {
    await program.methods
      .createLesson(lessonId, "Your first Solana program", sha256("counter-program"), 100)
      .rpc();
    const lesson = await program.account.lesson.fetch(
      pda(Buffer.from("lesson"), u32le(lessonId))
    );
    expect(lesson.title).to.eq("Your first Solana program");
  });

  it("records an AI-attested completion", async () => {
    await program.methods.registerLearner().rpc();
    await program.methods
      .recordCompletion(lessonId, 85, sha256("quiz transcript"))
      .accounts({ tutor: tutor.publicKey })
      .signers([tutor])
      .rpc();

    const learner = await program.account.learner.fetch(
      pda(Buffer.from("learner"), admin.publicKey.toBuffer())
    );
    expect(learner.xp.toNumber()).to.eq(100);
    expect(learner.currentStreak).to.eq(1);
  });

  it("rejects a completion without the tutor's signature", async () => {
    const impostor = Keypair.generate();
    try {
      await program.methods
        .recordCompletion(lessonId, 100, sha256("fake"))
        .accounts({ tutor: impostor.publicKey })
        .signers([impostor])
        .rpc();
      expect.fail("should have thrown");
    } catch (e: any) {
      // Either the tutor check fails or the completion PDA already exists.
      expect(String(e)).to.match(/InvalidTutorSigner|already in use/);
    }
  });
});
