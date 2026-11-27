use anchor_lang::prelude::*;

#[error_code]
pub enum OwlError {
    #[msg("Only the admin can do this")]
    Unauthorized,
    #[msg("Lesson title is longer than 64 bytes")]
    TitleTooLong,
    #[msg("Score must be between 0 and 100")]
    InvalidScore,
    #[msg("Score is below the passing threshold")]
    ScoreTooLow,
    #[msg("Completion must be co-signed by the tutor attestation key")]
    InvalidTutorSigner,
    #[msg("Arithmetic overflow")]
    Overflow,
}
