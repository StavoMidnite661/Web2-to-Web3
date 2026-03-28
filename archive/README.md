# Archive Contents

This directory contains all deprecated, obsolete, and development artifacts from the SOVR bridge project.

## Archive Structure

### `/archive/deployment_guides/`
**Purpose**: Historical deployment documentation and guides
**Contents**:
- Multiple deployment guide versions (DEPLOYMENT.md, MANUAL_DEPLOYMENT_INSTRUCTIONS.md, etc.)
- Edge function debugging and fixes (EDGE_FUNCTION_*.md)
- Network configuration updates (BASE_NETWORK_UPDATE.md)
- Setup guides for Stripe, Supabase, webhooks
- Issue resolution and emergency deployment documentation

**Why Archived**: These documents represent the development journey and multiple deployment attempts. The current working system uses streamlined deployment processes.

### `/archive/old_contracts/`
**Purpose**: Previous versions of smart contract files
**Contents**:
- COMPLETE_USDStablecoinSOVR.sol
- DEPLOY_READY_USDStablecoinSOVR.sol
- FIXED_USDStablecoinSOVR.sol
- SIMPLE_USDStablecoinSOVR.sol

**Why Archived**: These are obsolete versions. The current working contracts are in `/workspace/sovr-bridge-contracts/` and `/workspace/smart-contracts/`.

### `/archive/debug_files/`
**Purpose**: Development debugging materials and research plans
**Contents**:
- Browser screenshots and debug logs
- Research plan files (research_plan_*.md)
- Memory files and progress tracking
- Old research documentation

**Why Archived**: Development artifacts no longer needed for production system.

### `/archive/old_projects/`
**Purpose**: Previous project iterations that are deprecated
**Contents**:
- sovr-bridge/ - Old bridge project
- web3-virtual-card-bridge/ - Virtual card bridge project

**Why Archived**: These represent earlier approaches that were superseded by the current SOVR bridge system.

### `/archive/temp_files/`
**Purpose**: Temporary scripts, tests, and development utilities
**Contents**:
- Test scripts (test_*.sh)
- Database utilities (fix-database-tables.sql, apply-optimizations.sql)
- Generate card scripts (generate-card.ts)
- Deployment scripts (deploy.sh)
- Configuration files

**Why Archived**: These were one-time development utilities and are no longer needed.

### `/archive/user_inputs/`
**Purpose**: Old user pasted text files
**Contents**:
- Various pasted-text-*.txt files from development sessions
- Debug information and technical notes

**Why Archived**: These were temporary development inputs. The important SOVR holdings image remains in `/workspace/user_input_files/`.

### `/archive/extracted_content/`
**Purpose**: Extracted documents from PDF research
**Contents**:
- Extracted JSON from blockchain security reports
- LayerZero whitepaper extracts
- Stablecoin research documents

**Why Archived**: Research source materials that informed the current system design.

## Retrieval

If you need to access any of these archived files:

1. Check the specific archive directory
2. Files are preserved exactly as they were moved
3. File timestamps and permissions are maintained
4. No files have been deleted, only reorganized

## Cleanup Date

All files moved to archive on: 2025-11-17  
Reason: Workspace cleanup and organization  
Total files archived: 60+ files across 6 categories

## Current Working System

The current production system consists of:
- `/workspace/sovr-bridge-contracts/` - Active bridge contracts
- `/workspace/supabase/` - Active backend infrastructure  
- `/workspace/web3-bridge-frontend/` - Active frontend application
- `/workspace/docs/` - Current research documentation
- `/workspace/smart-contracts/` - Original SOVR contracts