# SSH Access

- Host: 3.141.244.65
- User: ubuntu
- Key: sciberdragonkey.pem (here in the credentials)

## Set Key Permissions (required before first use)
`chmod 400 /PATH/TO/sciberdragonkey.pem`

## Connect
`ssh -i /PATH/TO/sciberdragonkey.pem ubuntu@3.141.244.65`