# SSH Access

- Host: 3.141.244.65
- User: ubuntu
- Key: sciberdragonkey.pem (here in the credentials)

## Set Key Permissions (required before first use)
chmod 400 /path/to/sciberdragonkey.pem

## Connect
ssh -i /path/to/sciberdragonkey.pem ubuntu@3.141.244.65