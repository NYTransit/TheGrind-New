# SAT Question Validator

## Overview

The SAT Question Validator is an automated system that uses OpenAI's GPT-4o-mini to validate the correctness of answer keys in our SAT question database. It compares our stored correct answers against AI analysis and flags potential mismatches.

## Features

- **Automated Validation**: Uses OpenAI GPT-4o-mini to analyze questions
- **Rate Limiting**: Respects OpenAI Tier 3 API limits with automatic throttling
- **Voting System**: Low-confidence answers get multiple votes for accuracy
- **Heuristic Prechecks**: Filters out problematic questions before API calls
- **Progress Tracking**: Resumable processing with progress persistence
- **Comprehensive Reporting**: Detailed statistics and exclusion reasons
- **Caching**: SHA256-based caching to avoid reprocessing unchanged questions

## Quick Start

```bash
# Test with 3 questions (recommended first run)
tsx scripts/run-validator.ts

# Dry run with 200 random questions
tsx scripts/question-validator.ts dry

# Validate specific number of questions
tsx scripts/question-validator.ts sample 50

# Full database validation (use carefully - expensive)
tsx scripts/question-validator.ts all

# Resume interrupted validation
tsx scripts/question-validator.ts resume
```

## Configuration

Edit `config/limits.json` with your OpenAI Tier 3 limits:

```json
{
  "gpt-4o-mini": {
    "RPM": 500,
    "TPM": 200000
  }
}
```

## Output Files

The validator creates several output files in the `/out` directory:

- **`good_items.jsonl`**: Questions that passed validation
- **`bad_items.jsonl`**: Questions that failed validation  
- **`bad_items_review.csv`**: Human-readable CSV for manual review
- **`summary.txt`**: Complete validation statistics
- **`progress.json`**: Progress tracking for resumption

## Validation Logic

### Heuristic Prechecks (before API calls)
- **Duplicate Choices**: Questions with identical answer choices
- **AOA Patterns**: "All/None of the above" options  
- **Negation Risk**: Questions with "NOT" but unclear negation markers

### OpenAI Validation
- **Single Vote**: High confidence (≥0.8) answers accepted immediately
- **Multiple Votes**: Low confidence triggers 2 additional votes, majority wins
- **Agreement Check**: Model answer compared to stored correct answer

### Decision Logic
- **Keep**: Model agrees with stored answer AND has majority vote
- **Exclude**: Model disagrees, no majority, or validation errors

## Rate Limiting

The system implements sophisticated rate limiting to stay within OpenAI limits:

- **RPM Throttling**: 90% of configured requests per minute
- **TPM Budgeting**: 90% of configured tokens per minute  
- **Exponential Backoff**: Handles 429 rate limit errors gracefully
- **Progress Persistence**: Saves state every 10 questions for crash recovery

## Example Results

```
=== Quick Test Results ===
Processed: 200
Agreement rate: 73.50%
Tokens used: 45,231
Cost estimate: $0.0068

Top Exclusion Reasons:
- model disagrees: 31
- duplicate choices: 12
- validation error: 8
- negation risk: 2
```

## Cost Estimation

- **gpt-4o-mini**: ~$0.00015 per 1K tokens
- **Average question**: ~225 tokens (150 input + 75 output)
- **Cost per question**: ~$0.000034
- **1000 questions**: ~$0.034

## Safety Features

- **Dry Run Mode**: Test without making database changes
- **Cache System**: Avoids reprocessing identical questions
- **Error Recovery**: Graceful handling of API failures
- **Progress Tracking**: Resume from interruption points
- **Rate Limiting**: Prevents API quota violations

## Manual Review Process

After validation, review excluded questions in `bad_items_review.csv`:

1. **Model Disagrees**: Check if stored answer is actually wrong
2. **Low Confidence**: Verify question clarity and answer options
3. **Validation Errors**: Fix malformed questions or choices
4. **Heuristic Flags**: Review for actual issues vs false positives

## Integration

The validator can be integrated into CI/CD pipelines:

```bash
# Validate new questions before deployment
npm run validate:sample 100

# Full monthly validation
npm run validate:all

# Resume after interruption  
npm run validate:resume
```

## Troubleshooting

### Common Issues

1. **Rate Limiting**: Reduce RPM/TPM limits in config
2. **JSON Parsing Errors**: Usually indicates question formatting issues
3. **Network Timeouts**: Check internet connection and OpenAI status
4. **Memory Issues**: Process smaller batches with sample command

### Environment Variables

- `OPENAI_API_KEY`: Required for API access
- `NODE_ENV`: Set to 'development' for detailed logging

## Contributing

When modifying the validator:

1. Test with small samples first (`tsx scripts/run-validator.ts`)
2. Update rate limiting logic carefully to avoid API violations
3. Maintain backward compatibility with existing cache format
4. Add comprehensive error handling for new validation rules

## Next Steps

- [ ] Cross-model validation (multiple AI models)
- [ ] Automated email reports for batch validations
- [ ] Integration with question authoring workflow
- [ ] Performance optimization for large-scale validation