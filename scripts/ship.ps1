param(
    [Parameter(Mandatory=$true)][string]$Type,
    [Parameter(Mandatory=$true)][string]$Scope,
    [Parameter(Mandatory=$true)][string]$Subject,
    [Parameter(Mandatory=$false)][string]$Body = ""
)

node scripts/commit-and-push.mjs $Type $Scope $Subject $Body
