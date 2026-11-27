use anchor_lang::prelude::*;

/// Global settings. PDA: ["config"]
#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    /// Backend key that co-signs completions after the AI tutor grades a quiz.
    pub tutor_signer: Pubkey,
    pub lesson_count: u32,
    pub bump: u8,
}

impl Config {
    pub const SEED: &'static [u8] = b"config";
}

/// A published lesson. PDA: ["lesson", lesson_id (u32 LE)]
#[account]
#[derive(InitSpace)]
pub struct Lesson {
    pub id: u32,
    #[max_len(64)]
    pub title: String,
    /// sha256 of the lesson script JSON.
    pub content_hash: [u8; 32],
    pub xp_reward: u32,
    pub completions: u64,
    pub bump: u8,
}

impl Lesson {
    pub const SEED: &'static [u8] = b"lesson";
    pub const MAX_TITLE_LEN: usize = 64;
}

/// A learner's progress. PDA: ["learner", authority]
#[account]
#[derive(InitSpace)]
pub struct Learner {
    pub authority: Pubkey,
    pub xp: u64,
    pub lessons_completed: u32,
    pub current_streak: u16,
    /// Unix day number (timestamp / 86400) of the last completion.
    pub last_active_day: i64,
    pub bump: u8,
}

impl Learner {
    pub const SEED: &'static [u8] = b"learner";
}

/// Proof-of-learning credential. PDA: ["completion", authority, lesson_id (u32 LE)]
#[account]
#[derive(InitSpace)]
pub struct Completion {
    pub learner: Pubkey,
    pub lesson_id: u32,
    pub score: u8,
    /// sha256 of the quiz transcript, so the grading can be audited off-chain.
    pub transcript_hash: [u8; 32],
    pub xp_awarded: u64,
    pub completed_at: i64,
    pub bump: u8,
}

impl Completion {
    pub const SEED: &'static [u8] = b"completion";
}
