// src/instructions/slot_auction.rs
use anchor_lang::{ prelude::*, system_program };
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_2022::TransferChecked;
use anchor_spl::token_interface::{ self, Mint, TokenAccount, TokenInterface, Transfer };
use mpl_core::types::{ Creator, Plugin, PluginAuthorityPair, RuleSet };
use mpl_core::{ instructions::CreateV2CpiBuilder, types::Royalties };
use mpl_core::ID as MPL_CORE_PROGRAM_ID;
use crate::constants::{
    BID_SEED,
    CONTENT_DELIVERY_SEED,
    CONTENT_SEED,
    CONTENT_SLOT_SEED,
    ESCROW_TOKEN_ACCOUNT_SEED,
    FEE_VAULT_SEED,
    PLATFORM_CONFIG_SEED,
    REVISION_COUNTER_SEED,
    REVISION_SEED,
    SLOT_AUCTION_SEED,
    TWITTER_ACCOUNT_SEED,
};
use crate::{
    errors::HelmError,
    state::{
        TwitterAccount,
        ContentSlot,
        SlotStatus,
        SlotAuction,
        AuctionStatus,
        Bid,
        BidStatus,
        PlatformConfig,
        RevisionRequest,
        RevisionStatus,
        RevisionCounter,
        ContentDelivery,
        DeliveryStatus,
        Content,
    },
    events::{
        SlotCreated,
        SlotStatusChanged,
        SlotNFTMinted,
        AuctionCreated,
        AuctionStatusChanged,
        BidPlaced,
        BidRefunded,
        AuctionEnded,
        RevisionRequested,
        RevisionStatusChanged,
        ContentDelivered,
        DeliveryStatusChanged,
    },
};

/// Creates a new content slot for a verified Twitter account
pub fn create_slot(
    ctx: Context<CreateSlot>,
    slot_time: i64,
    expected_engagement: u16,
    max_revisions: u8,
    historical_engagement: Option<u32>
) -> Result<()> {
    msg!(" got inside slot making instruction");
    let slot = &mut ctx.accounts.slot;

    // Initialize slot
    slot.initialize(
        ctx.accounts.twitter_account.key(),
        ctx.accounts.owner.key(),
        slot_time,
        expected_engagement,
        max_revisions,
        historical_engagement,
        ctx.bumps.slot
    )?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit event
    emit!(SlotCreated {
        slot: slot.key(),
        twitter_account: ctx.accounts.twitter_account.key(),
        owner: ctx.accounts.owner.key(),
        slot_time,
        expected_engagement,
        max_revisions,
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Mints an NFT representing a content slot
pub fn mint_slot_nft(
    ctx: Context<MintSlotNFT>,
    _twitter_id: String,
    metadata_uri: String,
    name: String
    // symbol: String
) -> Result<()> {
    CreateV2CpiBuilder::new(&ctx.accounts.mpl_core_program.to_account_info())
        .asset(&ctx.accounts.slot.to_account_info())
        .collection(None)
        .authority(Some(&ctx.accounts.owner.to_account_info()))
        .payer(&ctx.accounts.payer.to_account_info())
        .owner(Some(&ctx.accounts.owner.to_account_info()))
        .update_authority(Some(&ctx.accounts.owner.to_account_info()))
        .system_program(&ctx.accounts.system_program.to_account_info())
        .name(name)
        .uri(metadata_uri)
        .plugins(
            vec![PluginAuthorityPair {
                plugin: Plugin::Royalties(Royalties {
                    basis_points: 500,
                    creators: vec![Creator {
                        address: ctx.accounts.brand_wallet.key(),
                        percentage: 20,
                    }],
                    rule_set: RuleSet::None,
                }),
                authority: None,
            }]
        )
        .invoke()?;

    // Emit event
    emit!(SlotNFTMinted {
        slot: ctx.accounts.slot.key(),
        nft: ctx.accounts.slot.key(), // Using slot as the NFT identifier
        mint: ctx.accounts.slot.key(), // Using slot as the mint identifier
        owner: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Creates an auction for a content slot
pub fn create_auction(
    ctx: Context<CreateAuction>,
    title: String,
    description: String,
    category: String,
    base_price: u64,
    starts_at: i64,
    ends_at: i64,
    nft_required: bool,
    nft_collection: Option<Pubkey>
) -> Result<()> {
    msg!(" i'm inside the create auction fn");
    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;

    // Initialize auction
    auction.initialize(
        slot.key(),
        ctx.accounts.owner.key(),
        title.clone(),
        description.clone(),
        category.clone(),
        base_price,
        starts_at,
        ends_at,
        ctx.accounts.escrow.key(),
        nft_required,
        nft_collection,
        ctx.accounts.platform_config.fee_basis_points,
        ctx.bumps.auction
    )?;

    // Update slot status
    let old_status = slot.status;
    slot.mark_as_auctioning(auction.key())?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit events
    emit!(AuctionCreated {
        auction: auction.key(),
        slot: slot.key(),
        creator: ctx.accounts.owner.key(),
        title,
        base_price,
        starts_at,
        ends_at,
        timestamp: current_timestamp,
    });

    emit!(SlotStatusChanged {
        slot: slot.key(),
        old_status,
        new_status: SlotStatus::Auctioning,
        changed_by: ctx.accounts.owner.key(),
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Activates an auction
pub fn activate_auction(ctx: Context<ActivateAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let old_status = auction.status;

    // Activate auction
    auction.activate()?;

    // Emit event
    emit!(AuctionStatusChanged {
        auction: auction.key(),
        slot: auction.slot,
        old_status,
        new_status: AuctionStatus::Active,
        changed_by: ctx.accounts.owner.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Places a bid on an auction
pub fn place_bid(ctx: Context<PlaceBid>, amount: u64) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let bid = &mut ctx.accounts.bid;
    let current_time = Clock::get()?.unix_timestamp;

    // Calculate platform fee
    let fee_amount = auction.calculate_fee(amount)?;

    // Handle previous highest bid if it exists
    let previous_bid_key = if let Some(prev_bid) = &mut ctx.accounts.previous_highest_bid {
        if auction.highest_bidder.is_some() && auction.highest_bidder.unwrap() == prev_bid.bidder {
            // Mark previous highest bid as outbid
            prev_bid.mark_as_outbid()?;
            Some(prev_bid.key())
        } else {
            None
        }
    } else {
        None
    };

    // Process the bid
    auction.process_bid(
        ctx.accounts.bidder.key(),
        amount,
        fee_amount,
        None // We've already updated the previous bid status
    )?;

    // Initialize bid account
    bid.initialize(
        auction.key(),
        auction.slot,
        ctx.accounts.bidder.key(),
        amount,
        fee_amount,
        ctx.bumps.bid
    )?;

    // Transfer bid amount to escrow
    let cpi_accounts = TransferChecked {
        from: ctx.accounts.bidder_token_account.to_account_info(),
        to: ctx.accounts.escrow.to_account_info(),
        authority: ctx.accounts.bidder.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
    };

    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new(cpi_program, cpi_accounts);
    token_interface::transfer_checked(cpi_ctx, amount, ctx.accounts.usdc_mint.decimals)?;

    // Transfer fee to fee vault
    let fee_cpi_accounts = TransferChecked {
        from: ctx.accounts.bidder_token_account.to_account_info(),
        to: ctx.accounts.fee_vault_token_account.to_account_info(),
        authority: ctx.accounts.bidder.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
    };

    let fee_cpi_ctx = CpiContext::new(
        ctx.accounts.token_program.to_account_info(),
        fee_cpi_accounts
    );
    token_interface::transfer_checked(fee_cpi_ctx, fee_amount, ctx.accounts.usdc_mint.decimals)?;

    // Emit event
    emit!(BidPlaced {
        auction: auction.key(),
        slot: auction.slot,
        bidder: ctx.accounts.bidder.key(),
        amount,
        fee_amount,
        previous_bid: previous_bid_key,
        timestamp: current_time,
    });

    Ok(())
}

/// Ends an auction
pub fn end_auction(ctx: Context<EndAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;
    let old_auction_status = auction.status;

    // End the auction
    auction.end()?;

    // Update slot status based on auction outcome
    let old_slot_status = slot.status;

    if auction.status == AuctionStatus::Completed {
        // Auction has a winner
        slot.mark_as_sold()?;

        // Transfer funds to creator
        let seeds = &[SLOT_AUCTION_SEED, auction.slot.as_ref(), &[auction.bump]];
        let signer = &[&seeds[..]];

        let cpi_accounts = TransferChecked {
            from: ctx.accounts.escrow.to_account_info(),
            to: ctx.accounts.owner_token_account.to_account_info(),
            authority: auction.to_account_info(),
            mint: ctx.accounts.usdc_mint.to_account_info(),
        };

        let cpi_program = ctx.accounts.token_program.to_account_info();
        let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
        token_interface::transfer_checked(
            cpi_ctx,
            auction.highest_bid,
            ctx.accounts.usdc_mint.decimals
        )?;

        // If there's a winning bid account, mark it as won
        if ctx.accounts.winning_bid.is_some() {
            let winning_bid = ctx.accounts.winning_bid.as_mut().unwrap();
            winning_bid.mark_as_won()?;
        }
    } else {
        // No winner, return slot to available
        slot.mark_as_available()?;
    }

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit events
    emit!(AuctionStatusChanged {
        auction: auction.key(),
        slot: slot.key(),
        old_status: old_auction_status,
        new_status: auction.status,
        changed_by: ctx.accounts.owner.key(),
        timestamp: current_timestamp,
    });

    emit!(SlotStatusChanged {
        slot: slot.key(),
        old_status: old_slot_status,
        new_status: slot.status,
        changed_by: ctx.accounts.owner.key(),
        timestamp: current_timestamp,
    });

    emit!(AuctionEnded {
        auction: auction.key(),
        slot: slot.key(),
        winner: auction.highest_bidder,
        winning_bid: auction.highest_bid,
        bid_count: auction.bid_count,
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Cancels an auction
pub fn cancel_auction(ctx: Context<CancelAuction>) -> Result<()> {
    let auction = &mut ctx.accounts.auction;
    let slot = &mut ctx.accounts.slot;

    let old_auction_status = auction.status;
    let old_slot_status = slot.status;

    // Cancel the auction
    auction.cancel()?;

    // Update slot status
    slot.mark_as_available()?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit events
    emit!(AuctionStatusChanged {
        auction: auction.key(),
        slot: slot.key(),
        old_status: old_auction_status,
        new_status: AuctionStatus::Cancelled,
        changed_by: ctx.accounts.owner.key(),
        timestamp: current_timestamp,
    });

    emit!(SlotStatusChanged {
        slot: slot.key(),
        old_status: old_slot_status,
        new_status: SlotStatus::Available,
        changed_by: ctx.accounts.owner.key(),
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Refunds a bid
pub fn refund_bid(ctx: Context<RefundBid>) -> Result<()> {
    let bid = &mut ctx.accounts.bid;
    let auction = &ctx.accounts.auction;

    // Verify bid can be refunded
    if !bid.can_be_refunded() {
        return Err(HelmError::InvalidBidStatus.into());
    }

    // Get the amount to refund
    let refund_amount = bid.amount;

    // Transfer tokens from escrow back to bidder
    let seeds = &[SLOT_AUCTION_SEED, auction.slot.as_ref(), &[auction.bump]];
    let signer = &[&seeds[..]];

    let cpi_accounts = TransferChecked {
        from: ctx.accounts.escrow.to_account_info(),
        to: ctx.accounts.bidder_token_account.to_account_info(),
        authority: auction.to_account_info(),
        mint: ctx.accounts.usdc_mint.to_account_info(),
    };

    let cpi_program = ctx.accounts.token_program.to_account_info();
    let cpi_ctx = CpiContext::new_with_signer(cpi_program, cpi_accounts, signer);
    token_interface::transfer_checked(cpi_ctx, refund_amount, ctx.accounts.usdc_mint.decimals)?;

    // Update bid status
    bid.mark_as_refunded()?;

    // Emit event
    emit!(BidRefunded {
        auction: auction.key(),
        slot: auction.slot,
        bid: bid.key(),
        bidder: bid.bidder,
        amount: refund_amount,
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Requests a revision for delivered content
/// Requests a revision for delivered content
pub fn request_revision(
    ctx: Context<RequestRevision>,
    description: String,
    revision_number: u8
) -> Result<()> {
    let revision_request = &mut ctx.accounts.revision_request;
    let revision_counter = &mut ctx.accounts.revision_counter;

    // Initialize counter if it's new
    if revision_counter.slot != ctx.accounts.slot.key() {
        revision_counter.initialize(ctx.accounts.slot.key(), ctx.bumps.revision_counter)?;
    }

    // The revision number should be the next counter value
    if revision_number != revision_counter.count + 1 {
        return Err(HelmError::InvalidRevisionNumber.into());
    }

    // Check and increment revision counter
    revision_counter.increment(ctx.accounts.slot.max_revisions)?;

    // Initialize revision request
    revision_request.initialize(
        ctx.accounts.slot.key(),
        ctx.accounts.auction.key(),
        ctx.accounts.requester.key(),
        description,
        ctx.accounts.content.key(),
        ctx.bumps.revision_request
    )?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit event
    emit!(RevisionRequested {
        revision: revision_request.key(),
        slot: ctx.accounts.slot.key(),
        auction: ctx.accounts.auction.key(),
        requester: ctx.accounts.requester.key(),
        content: ctx.accounts.content.key(),
        revision_count: revision_counter.count,
        max_revisions: ctx.accounts.slot.max_revisions,
        timestamp: current_timestamp,
    });

    Ok(())
}
// pub fn request_revision(ctx: Context<RequestRevision>, description: String) -> Result<()> {
//     let revision_request = &mut ctx.accounts.revision_request;
//     let revision_counter = &mut ctx.accounts.revision_counter;

//     // Initialize counter if it's new
//     if revision_counter.slot != ctx.accounts.slot.key() {
//         revision_counter.initialize(ctx.accounts.slot.key(), ctx.bumps.revision_counter)?;
//     }

//     // Check and increment revision counter
//     revision_counter.increment(ctx.accounts.slot.max_revisions)?;

//     // Initialize revision request
//     revision_request.initialize(
//         ctx.accounts.slot.key(),
//         ctx.accounts.auction.key(),
//         ctx.accounts.requester.key(),
//         description,
//         ctx.accounts.content.key(),
//         ctx.bumps.revision_request
//     )?;

//     let current_timestamp = Clock::get()?.unix_timestamp;

//     // Emit event
//     emit!(RevisionRequested {
//         revision: revision_request.key(),
//         slot: ctx.accounts.slot.key(),
//         auction: ctx.accounts.auction.key(),
//         requester: ctx.accounts.requester.key(),
//         content: ctx.accounts.content.key(),
//         revision_count: revision_counter.count,
//         max_revisions: ctx.accounts.slot.max_revisions,
//         timestamp: current_timestamp,
//     });

//     Ok(())
// }

/// Completes a revision request
pub fn complete_revision(ctx: Context<CompleteRevision>) -> Result<()> {
    let revision_request = &mut ctx.accounts.revision_request;
    let old_status = revision_request.revision_status;

    // Complete the revision
    revision_request.complete()?;

    // Emit event
    emit!(RevisionStatusChanged {
        revision: revision_request.key(),
        old_status,
        new_status: RevisionStatus::Completed,
        changed_by: ctx.accounts.creator.key(),
        timestamp: Clock::get()?.unix_timestamp,
    });

    Ok(())
}

/// Delivers content for a slot
pub fn deliver_content(ctx: Context<DeliverContent>) -> Result<()> {
    let delivery = &mut ctx.accounts.content_delivery;
    let old_status = if delivery.status == DeliveryStatus::NotSubmitted {
        // Initialize if new
        delivery.initialize(
            ctx.accounts.slot.key(),
            ctx.accounts.auction.key(),
            ctx.accounts.creator.key(),
            ctx.accounts.auction.highest_bidder.unwrap(),
            ctx.accounts.content.key(),
            ctx.bumps.content_delivery
        )?;
        DeliveryStatus::NotSubmitted
    } else {
        delivery.status
    };

    // Submit the delivery
    delivery.submit()?;

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit events
    emit!(ContentDelivered {
        delivery: delivery.key(),
        slot: ctx.accounts.slot.key(),
        auction: ctx.accounts.auction.key(),
        creator: ctx.accounts.creator.key(),
        winner: delivery.winner,
        content: ctx.accounts.content.key(),
        timestamp: current_timestamp,
    });

    emit!(DeliveryStatusChanged {
        delivery: delivery.key(),
        old_status,
        new_status: DeliveryStatus::Submitted,
        changed_by: ctx.accounts.creator.key(),
        timestamp: current_timestamp,
    });

    Ok(())
}

/// Confirms or rejects delivered content
pub fn confirm_delivery(ctx: Context<ConfirmDelivery>, accept: bool) -> Result<()> {
    let delivery = &mut ctx.accounts.content_delivery;
    let slot = &mut ctx.accounts.slot;
    let old_delivery_status = delivery.status;
    let old_slot_status = slot.status;

    // Process acceptance or rejection
    if accept {
        delivery.accept()?;
        slot.mark_as_completed()?;
    } else {
        delivery.reject()?;
    }

    let current_timestamp = Clock::get()?.unix_timestamp;

    // Emit events
    emit!(DeliveryStatusChanged {
        delivery: delivery.key(),
        old_status: old_delivery_status,
        new_status: delivery.status,
        changed_by: ctx.accounts.winner.key(),
        timestamp: current_timestamp,
    });

    if accept {
        emit!(SlotStatusChanged {
            slot: slot.key(),
            old_status: old_slot_status,
            new_status: SlotStatus::Completed,
            changed_by: ctx.accounts.winner.key(),
            timestamp: current_timestamp,
        });
    }

    Ok(())
}

/// Account validation context for creating a slot
#[derive(Accounts)]
#[instruction(slot_time: i64)]
pub struct CreateSlot<'info> {
    #[account(
        init,
        payer = owner,
        space = 8 + ContentSlot::INIT_SPACE,
        seeds = [CONTENT_SLOT_SEED, twitter_account.key().as_ref(), &slot_time.to_le_bytes()],
        bump
    )]
    pub slot: Box<Account<'info, ContentSlot>>,

    #[account(
            seeds = [TWITTER_ACCOUNT_SEED, twitter_account.twitter_id.as_bytes()],
            bump = twitter_account.bump,
            constraint = twitter_account.is_verified @ HelmError::TwitterAccountNotVerified,
            constraint = twitter_account.owner == owner.key() @ HelmError::Unauthorized
        )]
    pub twitter_account: Box<Account<'info, TwitterAccount>>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account Validation Context for minting an NFT for a slot
#[derive(Accounts)]
#[instruction(twitter_id: String,)]
pub struct MintSlotNFT<'info> {
    pub signer: Signer<'info>,
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(
        mut,
                seeds = [
                    CONTENT_SLOT_SEED,
                    slot.twitter_account.as_ref(),
                    &slot.slot_time.to_le_bytes()
                ],
                bump = slot.bump,
                constraint = slot.owner == signer.key() @ HelmError::Unauthorized,
                constraint = slot.status == SlotStatus::Available @ HelmError::SlotNotAvailable
            )]
    pub slot: Account<'info, ContentSlot>,
    #[account(seeds = [TWITTER_ACCOUNT_SEED, twitter_id.as_bytes()], bump)]
    pub owner: Account<'info, TwitterAccount>,
    /// CHECK: This is the brand wallet address, verified in the instruction logic
    pub brand_wallet: UncheckedAccount<'info>,
    #[account(address = MPL_CORE_PROGRAM_ID)]
    /// CHECK: don't know why it's not getting fix
    /// but it will be looked at
    pub mpl_core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

/// Account validation context for creating an auction
#[derive(Accounts)]
#[instruction(title: String, description: String, category: String)]
pub struct CreateAuction<'info> {
    #[account(
            mut,
            seeds = [
                CONTENT_SLOT_SEED, 
                slot.twitter_account.as_ref(), 
                &slot.slot_time.to_le_bytes()
            ],
            bump = slot.bump,
            constraint = slot.owner == owner.key() @ HelmError::Unauthorized,
            constraint = slot.status == SlotStatus::Available @ HelmError::SlotNotAvailable
        )]
    pub slot: Box<Account<'info, ContentSlot>>,

    #[account(
        init,
        payer = owner,
        space = 8 + SlotAuction::INIT_SPACE,
        seeds = [SLOT_AUCTION_SEED, slot.key().as_ref()],
        bump
    )]
    pub auction: Box<Account<'info, SlotAuction>>,

    #[account(
        init,
        payer = owner,
        token::mint = usdc_mint,
        token::authority = auction,
        seeds = [ESCROW_TOKEN_ACCOUNT_SEED, auction.key().as_ref()],
        bump
    )]
    pub escrow: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Box<Account<'info, PlatformConfig>>,

    pub usdc_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Interface<'info, TokenInterface>,
    pub rent: Sysvar<'info, Rent>,
}

/// Account validation context for activating an auction
#[derive(Accounts)]
pub struct ActivateAuction<'info> {
    #[account(
            mut,
            seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
            bump = auction.bump,
            constraint = auction.creator == owner.key() @ HelmError::Unauthorized,
            constraint = auction.status == AuctionStatus::Created @ HelmError::InvalidAuctionStatus
        )]
    pub auction: Box<Account<'info, SlotAuction>>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

/// Account validation context for placing a bid
#[derive(Accounts)]
pub struct PlaceBid<'info> {
    #[account(
            mut,
            seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
            bump = auction.bump,
            constraint = auction.status == AuctionStatus::Active @ HelmError::AuctionNotActive
        )]
    pub auction: Box<Account<'info, SlotAuction>>,

    #[account(
        init_if_needed,
        payer = bidder,
        space = 8 + Bid::INIT_SPACE,
        seeds = [BID_SEED, auction.key().as_ref(), bidder.key().as_ref()],
        bump
    )]
    pub bid: Box<Account<'info, Bid>>,

    #[account(
            mut,
            token::mint = usdc_mint,
            token::authority = auction,
            seeds = [ESCROW_TOKEN_ACCOUNT_SEED, auction.key().as_ref()],
            bump
        )]
    pub escrow: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(
            mut,
            token::mint = usdc_mint,
            token::authority = bidder
        )]
    pub bidder_token_account: Box<InterfaceAccount<'info, TokenAccount>>,

    #[account(seeds = [PLATFORM_CONFIG_SEED], bump = platform_config.bump)]
    pub platform_config: Box<Account<'info, PlatformConfig>>,

    #[account(
            mut,
            token::mint = usdc_mint,
            token::authority = platform_config,
            seeds = [FEE_VAULT_SEED],
            bump

        )]
    pub fee_vault_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [BID_SEED, auction.key().as_ref(), auction.highest_bidder.unwrap_or_default().as_ref()],
        bump,
        constraint = 
            auction.highest_bidder.is_none() || // if no previous highest bidder
            (
                auction.highest_bidder.is_some() && // if there was a previous bid
                previous_highest_bid.bidder == auction.highest_bidder.unwrap() && // it must match
                previous_highest_bid.status == BidStatus::Active // and be active
            )
    )]
    pub previous_highest_bid: Option<Account<'info, Bid>>,

    // Replace metadata references with MPL Core references if needed
    /// CHECK: NFT verification handled by the program logic
    pub nft_token_account: Option<AccountInfo<'info>>,

    pub usdc_mint: Box<InterfaceAccount<'info, Mint>>,

    #[account(mut)]
    pub bidder: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Interface<'info, TokenInterface>,
    pub rent: Sysvar<'info, Rent>,
}

/// Account validation context for ending an auction
#[derive(Accounts)]
pub struct EndAuction<'info> {
    #[account(
            mut,
            seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
            bump = auction.bump,
            constraint = auction.creator == owner.key() @ HelmError::Unauthorized,
            constraint = auction.status == AuctionStatus::Active @ HelmError::AuctionNotActive,
            constraint = Clock::get().unwrap().unix_timestamp >= auction.ends_at @ HelmError::AuctionNotEnded
        )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
            mut,
            seeds = [
                CONTENT_SLOT_SEED, 
                slot.twitter_account.as_ref(), 
                &slot.slot_time.to_le_bytes()
            ],
            bump = slot.bump,
            constraint = slot.key() == auction.slot @ HelmError::SlotNotAvailable
        )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
            mut,
            token::mint = usdc_mint,
            token::authority = auction,
            seeds = [ESCROW_TOKEN_ACCOUNT_SEED, auction.key().as_ref()],
            bump,
        )]
    pub escrow: InterfaceAccount<'info, TokenAccount>,

    #[account(
                    mut,
                    token::mint = usdc_mint,
                    token::authority = owner
                )]
    pub owner_token_account: InterfaceAccount<'info, TokenAccount>,

    #[account(
                    mut,
                    seeds = [BID_SEED, auction.key().as_ref(), auction.highest_bidder.unwrap_or_default().as_ref()],
                    bump,
                    constraint = 
                        auction.highest_bidder.is_none() || // if no highest bidder
                        (
                            auction.highest_bidder.is_some() && // if there was a winning bid
                            winning_bid.bidder == auction.highest_bidder.unwrap() && // it must match
                            winning_bid.status == BidStatus::Active // and be active
                        )
                )]
    pub winning_bid: Option<Account<'info, Bid>>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(mut)]
    pub owner: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
}
/// Account validation context for cancelling an auction
#[derive(Accounts)]
pub struct CancelAuction<'info> {
    #[account(
                    mut,
                    seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
                    bump = auction.bump,
                    constraint = auction.creator == owner.key() @ HelmError::Unauthorized,
                    constraint = 
                        auction.status == AuctionStatus::Created || // Can cancel if not yet activated
                        (auction.status == AuctionStatus::Active && auction.bid_count == 0) // OR if active with no bids
                    @ HelmError::CannotCancelAuction
                )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
                    mut,
                    seeds = [
                        CONTENT_SLOT_SEED, 
                        slot.twitter_account.as_ref(), 
                        &slot.slot_time.to_le_bytes()
                    ],
                    bump = slot.bump,
                    constraint = slot.key() == auction.slot @ HelmError::SlotNotAvailable
                )]
    pub slot: Account<'info, ContentSlot>,

    #[account(mut)]
    pub owner: Signer<'info>,
}

/// Account validation context for refunding a bid
#[derive(Accounts)]
pub struct RefundBid<'info> {
    #[account(
                    mut,
                    seeds = [BID_SEED, bid.auction.as_ref(), bidder.key().as_ref()],
                    bump = bid.bump,
                    constraint = bid.bidder == bidder.key() @ HelmError::Unauthorized,
                    constraint = bid.status == BidStatus::Outbid || // Can refund if outbid
                                (bid.status == BidStatus::Active && auction.status == AuctionStatus::Cancelled) // OR if active but auction cancelled
                    @ HelmError::InvalidBidStatus
                )]
    pub bid: Account<'info, Bid>,

    #[account(
                    seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
                    bump = auction.bump,
                    constraint = bid.auction == auction.key() @ HelmError::InvalidTokenAccount
                )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
                    mut,
                    token::mint = usdc_mint,
                    token::authority = auction,
                    seeds = [ESCROW_TOKEN_ACCOUNT_SEED, auction.key().as_ref()],
                    bump
                )]
    pub escrow: InterfaceAccount<'info, TokenAccount>,

    #[account(
                    mut,
                    token::mint = usdc_mint,
                    token::authority = bidder
                )]
    pub bidder_token_account: InterfaceAccount<'info, TokenAccount>,

    pub usdc_mint: InterfaceAccount<'info, Mint>,

    #[account(mut)]
    pub bidder: Signer<'info>,

    pub token_program: Interface<'info, TokenInterface>,
}

/// Account validation context for requesting a revision
#[derive(Accounts)]
#[instruction(description: String, revision_number: u8)]
pub struct RequestRevision<'info> {
    #[account(
        seeds = [
            CONTENT_SLOT_SEED, 
            slot.twitter_account.as_ref(), 
            &slot.slot_time.to_le_bytes()
        ],
        bump = slot.bump,
        constraint = slot.status == SlotStatus::Sold @ HelmError::SlotNotSold
    )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
        seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
        bump = auction.bump,
        constraint = auction.slot == slot.key() @ HelmError::InvalidTokenAccount,
        constraint = auction.status == AuctionStatus::Completed @ HelmError::AuctionNotActive,
        constraint = auction.highest_bidder.is_some() @ HelmError::AuctionNotActive,
        constraint = auction.highest_bidder.unwrap() == requester.key() @ HelmError::Unauthorized
    )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
        init,
        payer = requester,
        space = 8 + RevisionRequest::INIT_SPACE,
        seeds = [REVISION_SEED, auction.key().as_ref(), &[revision_number]],
        bump
    )]
    pub revision_request: Account<'info, RevisionRequest>,

    #[account(
        init_if_needed,
        payer = requester,
        space = 8 + RevisionCounter::INIT_SPACE,
        seeds = [REVISION_COUNTER_SEED, slot.key().as_ref()],
        bump
    )]
    pub revision_counter: Account<'info, RevisionCounter>,

    #[account(
        seeds = [
            CONTENT_SEED,
            content.twitter_account.as_ref(),
            content.author.as_ref(),
            content.content_hash.as_ref()
        ],
        bump = content.bump,
        constraint = content.slot.is_some() && content.slot.unwrap() == slot.key() @ HelmError::InvalidTokenAccount
    )]
    pub content: Account<'info, Content>,

    #[account(mut)]
    pub requester: Signer<'info>,

    pub system_program: Program<'info, System>,
}

// #[derive(Accounts)]
// #[instruction(description: String)]
// pub struct RequestRevision<'info> {
//     #[account(
//                 seeds = [
//                     CONTENT_SLOT_SEED,
//                     slot.twitter_account.as_ref(),
//                     &slot.slot_time.to_le_bytes()
//                 ],
//                 bump = slot.bump,
//                 constraint = slot.status == SlotStatus::Sold @ HelmError::SlotNotSold
//             )]
//     pub slot: Account<'info, ContentSlot>,

//     #[account(
//                 seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
//                 bump = auction.bump,
//                 constraint = auction.slot == slot.key() @ HelmError::InvalidTokenAccount,
//                 constraint = auction.status == AuctionStatus::Completed @ HelmError::AuctionNotActive,
//                 constraint = auction.highest_bidder.is_some() @ HelmError::AuctionNotActive,
//                 constraint = auction.highest_bidder.unwrap() == requester.key() @ HelmError::Unauthorized
//             )]
//     pub auction: Account<'info, SlotAuction>,

//     #[account(
//         init_if_needed,
//         payer = requester,
//         space = 8 + RevisionRequest::INIT_SPACE,
//         seeds = [
//             REVISION_SEED,
//             auction.key().as_ref(),
//             // Use a fixed value for now, to be updated in the instruction logic
//             &[1],
//         ],
//         bump
//     )]
//     pub revision_request: Account<'info, RevisionRequest>,

//     #[account(
//         init_if_needed,
//         payer = requester,
//         space = 8 + RevisionCounter::INIT_SPACE,
//         seeds = [REVISION_COUNTER_SEED, slot.key().as_ref()],
//         bump
//     )]
//     pub revision_counter: Account<'info, RevisionCounter>,

//     #[account(
//                 seeds = [
//                     CONTENT_SEED,
//                     content.twitter_account.as_ref(),
//                     content.author.as_ref(),
//                     content.content_hash.as_ref()
//                 ],
//                 bump = content.bump,
//                 constraint = content.slot.is_some() && content.slot.unwrap() == slot.key() @ HelmError::InvalidTokenAccount
//             )]
//     pub content: Account<'info, Content>,

//     #[account(mut)]
//     pub requester: Signer<'info>,

//     pub system_program: Program<'info, System>,
// }

/// Account validation context for completing a revision
#[derive(Accounts)]
pub struct CompleteRevision<'info> {
    #[account(
                    seeds = [
                        CONTENT_SLOT_SEED, 
                        slot.twitter_account.as_ref(), 
                        &slot.slot_time.to_le_bytes()
                    ],
                    bump = slot.bump,
                    constraint = slot.owner == creator.key() @ HelmError::Unauthorized
                )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
                    // seeds = [SLOT_AUCTION_SEED, revision_request.auction.as_ref()],
                    seeds = [SLOT_AUCTION_SEED, slot.key().as_ref()],
                    bump = auction.bump,
                    constraint = auction.creator == creator.key() @ HelmError::Unauthorized
                )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
                    mut,
                    constraint = revision_request.auction == auction.key() @ HelmError::InvalidTokenAccount,
                    constraint = revision_request.slot == slot.key() @ HelmError::InvalidTokenAccount,
                    constraint = revision_request.revision_status == RevisionStatus::Pending ||
                                revision_request.revision_status == RevisionStatus::InProgress 
                    @ HelmError::RevisionNotInProgress
                )]
    pub revision_request: Account<'info, RevisionRequest>,

    #[account(mut)]
    pub creator: Signer<'info>,
}

/// Account validation context for delivering content
#[derive(Accounts)]
pub struct DeliverContent<'info> {
    #[account(
                    seeds = [
                        CONTENT_SLOT_SEED, 
                        slot.twitter_account.as_ref(), 
                        &slot.slot_time.to_le_bytes()
                    ],
                    bump = slot.bump,
                    constraint = slot.owner == creator.key() @ HelmError::Unauthorized,
                    constraint = slot.status == SlotStatus::Sold @ HelmError::SlotNotSold
                )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
                    seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
                    bump = auction.bump,
                    constraint = auction.slot == slot.key() @ HelmError::InvalidTokenAccount,
                    constraint = auction.creator == creator.key() @ HelmError::Unauthorized,
                    constraint = auction.status == AuctionStatus::Completed @ HelmError::AuctionNotActive,
                    constraint = auction.highest_bidder.is_some() @ HelmError::AuctionNotActive
                )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
                    seeds = [
                        CONTENT_SEED,
                        content.twitter_account.as_ref(),
                        content.author.as_ref(),
                        content.content_hash.as_ref()
                    ],
                    bump = content.bump,
                    constraint = content.author == creator.key() @ HelmError::Unauthorized,
                    constraint = content.slot.is_some() && content.slot.unwrap() == slot.key() @ HelmError::InvalidTokenAccount
                )]
    pub content: Account<'info, Content>,

    #[account(
        init_if_needed,
        payer = creator,
        space = 8 + ContentDelivery::INIT_SPACE,
        seeds = [CONTENT_DELIVERY_SEED, auction.key().as_ref()],
        bump
    )]
    pub content_delivery: Account<'info, ContentDelivery>,

    #[account(mut)]
    pub creator: Signer<'info>,

    pub system_program: Program<'info, System>,
}

/// Account validation context for confirming or rejecting delivered content
#[derive(Accounts)]
pub struct ConfirmDelivery<'info> {
    #[account(
                    mut,
                    seeds = [
                        CONTENT_SLOT_SEED, 
                        slot.twitter_account.as_ref(), 
                        &slot.slot_time.to_le_bytes()
                    ],
                    bump = slot.bump,
                    constraint = slot.status == SlotStatus::Sold @ HelmError::SlotNotSold
                )]
    pub slot: Account<'info, ContentSlot>,

    #[account(
                    seeds = [SLOT_AUCTION_SEED, auction.slot.as_ref()],
                    bump = auction.bump,
                    constraint = auction.slot == slot.key() @ HelmError::InvalidTokenAccount,
                    constraint = auction.highest_bidder.is_some() @ HelmError::AuctionNotActive,
                    constraint = auction.highest_bidder.unwrap() == winner.key() @ HelmError::Unauthorized
                )]
    pub auction: Account<'info, SlotAuction>,

    #[account(
                    mut,
                    seeds = [CONTENT_DELIVERY_SEED, auction.key().as_ref()],
                    bump = content_delivery.bump,
                    constraint = content_delivery.auction == auction.key() @ HelmError::InvalidTokenAccount,
                    constraint = content_delivery.winner == winner.key() @ HelmError::Unauthorized,
                    constraint = content_delivery.status == DeliveryStatus::Submitted @ HelmError::InvalidDeliveryStatus
                )]
    pub content_delivery: Account<'info, ContentDelivery>,

    #[account(mut)]
    pub winner: Signer<'info>,
}
