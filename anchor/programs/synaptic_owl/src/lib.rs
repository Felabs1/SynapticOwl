//! SynapticOwl on-chain program.
//!
//! The AI tutor teaches out loud; this program keeps the record of what was learned:
//! - `Lesson` accounts pin a hash of each lesson script, so anyone can check that the
//!   lesson the tutor delivered is the one published on-chain.
//! - `Learner` accounts track XP, completed lessons and a daily streak.
//! - `Completion` accounts are proof-of-learning credentials. They can only be created
//!   when the learner AND the tutor's attestation key both sign, i.e. after the AI
//!   tutor has graded the learner's quiz.

use anchor_lang::prelude::*;

pub mod error;
pub mod state;

use error::OwlError;
use state::*;

declare_id!("7gNY71Vudz9hXFzxd4KT6w1X7JpvcFKaY9z583QLV8Gx");

/// Minimum quiz score (0-100) the tutor must attest for a completion to count.
pub const PASS_SCORE: u8 = 70;
const SECONDS_PER_DAY: i64 = 86_400;

#[program]
pub mod synaptic_owl {
    use super::*;

    /// One-time setup: stores the admin and the tutor's attestation key.
    pub fn initialize(ctx: Context<Initialize>, tutor_signer: Pubkey) -> Result<()> {
        let config = &mut ctx.accounts.config;
        config.admin = ctx.accounts.admin.key();
        config.tutor_signer = tutor_signer;
        config.lesson_count = 0;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Rotate the key the backend uses to attest quiz results.
    pub fn set_tutor_signer(ctx: Context<AdminOnly>, tutor_signer: Pubkey) -> Result<()> {
        ctx.accounts.config.tutor_signer = tutor_signer;
        Ok(())
    }

    /// Publish a lesson. `content_hash` is the sha256 of the lesson script JSON
    /// (see `lessons/*.json`) so its content can be verified against the chain.
    pub fn create_lesson(
        ctx: Context<CreateLesson>,
        lesson_id: u32,
        title: String,
        content_hash: [u8; 32],
        xp_reward: u32,
    ) -> Result<()> {
        require!(title.len() <= Lesson::MAX_TITLE_LEN, OwlError::TitleTooLong);

        let lesson = &mut ctx.accounts.lesson;
        lesson.id = lesson_id;
        lesson.title = title;
        lesson.content_hash = content_hash;
        lesson.xp_reward = xp_reward;
        lesson.completions = 0;
        lesson.bump = ctx.bumps.lesson;

        ctx.accounts.config.lesson_count = ctx
            .accounts
            .config
            .lesson_count
            .checked_add(1)
            .ok_or(OwlError::Overflow)?;
        Ok(())
    }

    /// A wallet opts in as a learner.
    pub fn register_learner(ctx: Context<RegisterLearner>) -> Result<()> {
        let learner = &mut ctx.accounts.learner;
        learner.authority = ctx.accounts.authority.key();
        learner.xp = 0;
        learner.lessons_completed = 0;
        learner.current_streak = 0;
        learner.last_active_day = 0;
        learner.bump = ctx.bumps.learner;
        Ok(())
    }

    /// Record that a learner passed a lesson's quiz. Co-signed by the tutor key,
    /// which the backend only does after the AI tutor grades the quiz.
    /// A completion PDA can be created once per (learner, lesson), so XP can't be farmed.
    pub fn record_completion(
        ctx: Context<RecordCompletion>,
        lesson_id: u32,
        score: u8,
        transcript_hash: [u8; 32],
    ) -> Result<()> {
        require!(score <= 100, OwlError::InvalidScore);
        require!(score >= PASS_SCORE, OwlError::ScoreTooLow);

        let now = Clock::get()?.unix_timestamp;
        let today = now / SECONDS_PER_DAY;

        let lesson = &mut ctx.accounts.lesson;
        let learner = &mut ctx.accounts.learner;

        // Streak: +1 if active yesterday, unchanged if already active today, else reset.
        learner.current_streak = match today - learner.last_active_day {
            0 => learner.current_streak.max(1),
            1 => learner.current_streak.saturating_add(1),
            _ => 1,
        };
        learner.last_active_day = today;

        // Bonus XP for a perfect score.
        let xp = if score == 100 {
            lesson.xp_reward as u64 + lesson.xp_reward as u64 / 4
        } else {
            lesson.xp_reward as u64
        };
        learner.xp = learner.xp.checked_add(xp).ok_or(OwlError::Overflow)?;
        learner.lessons_completed = learner
            .lessons_completed
            .checked_add(1)
            .ok_or(OwlError::Overflow)?;
        lesson.completions = lesson.completions.checked_add(1).ok_or(OwlError::Overflow)?;

        let completion = &mut ctx.accounts.completion;
        completion.learner = learner.authority;
        completion.lesson_id = lesson_id;
        completion.score = score;
        completion.transcript_hash = transcript_hash;
        completion.xp_awarded = xp;
        completion.completed_at = now;
        completion.bump = ctx.bumps.completion;

        emit!(LessonCompleted {
            learner: learner.authority,
            lesson_id,
            score,
            xp_awarded: xp,
            total_xp: learner.xp,
            streak: learner.current_streak,
        });
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(
        init,
        payer = admin,
        space = 8 + Config::INIT_SPACE,
        seeds = [Config::SEED],
        bump
    )]
    pub config: Account<'info, Config>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    #[account(mut, seeds = [Config::SEED], bump = config.bump, has_one = admin @ OwlError::Unauthorized)]
    pub config: Account<'info, Config>,
    pub admin: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(lesson_id: u32)]
pub struct CreateLesson<'info> {
    #[account(mut, seeds = [Config::SEED], bump = config.bump, has_one = admin @ OwlError::Unauthorized)]
    pub config: Account<'info, Config>,
    #[account(
        init,
        payer = admin,
        space = 8 + Lesson::INIT_SPACE,
        seeds = [Lesson::SEED, &lesson_id.to_le_bytes()],
        bump
    )]
    pub lesson: Account<'info, Lesson>,
    #[account(mut)]
    pub admin: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterLearner<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Learner::INIT_SPACE,
        seeds = [Learner::SEED, authority.key().as_ref()],
        bump
    )]
    pub learner: Account<'info, Learner>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(lesson_id: u32)]
pub struct RecordCompletion<'info> {
    #[account(seeds = [Config::SEED], bump = config.bump)]
    pub config: Account<'info, Config>,
    #[account(mut, seeds = [Lesson::SEED, &lesson_id.to_le_bytes()], bump = lesson.bump)]
    pub lesson: Account<'info, Lesson>,
    #[account(
        mut,
        seeds = [Learner::SEED, authority.key().as_ref()],
        bump = learner.bump,
        has_one = authority @ OwlError::Unauthorized
    )]
    pub learner: Account<'info, Learner>,
    #[account(
        init,
        payer = authority,
        space = 8 + Completion::INIT_SPACE,
        seeds = [Completion::SEED, authority.key().as_ref(), &lesson_id.to_le_bytes()],
        bump
    )]
    pub completion: Account<'info, Completion>,
    /// The learner's wallet; pays rent for the completion credential.
    #[account(mut)]
    pub authority: Signer<'info>,
    /// The backend's attestation key: proves the AI tutor graded this quiz.
    #[account(address = config.tutor_signer @ OwlError::InvalidTutorSigner)]
    pub tutor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[event]
pub struct LessonCompleted {
    pub learner: Pubkey,
    pub lesson_id: u32,
    pub score: u8,
    pub xp_awarded: u64,
    pub total_xp: u64,
    pub streak: u16,
}
