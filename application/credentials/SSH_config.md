# SSH Access

- Host: 3.141.244.65
- User: ubuntu
- Key: sciberdragonkey.pem (here in the credentials)

### Set Key Permissions (required before first use)
```bash
chmod 400 /<PATH>/<TO>/sciberdragonkey.pem
```

### Connect
```bash
ssh -i /<PATH>/<TO>/sciberdragonkey.pem ubuntu@3.141.244.65
```

---

### [OPTIONAL] Setting up alias in terminal:
This is really helpful by condensing the above lines into one command! Save yourself the keystrokes :)

#### Bash: 
    nano ~/.bashrc

OR

#### ZShell:
    nano ~/.zshrc

*By default, Mac terminal uses Zsh and WSL uses Bash*

Scroll to the bottom of this config file and paste the following line:
```bash
# server ssh alias 
alias connect="ssh -i /<PATH>/<TO>/sciberdragonkey.pem ubuntu@3.141.244.65"
```

This allows you to SSH into our server with keyword `connect`, feel free to change it to whatever.
##### ***please replace `<PATH>/<TO>` with the actual path to the `.pem` file, `~/` is not a bad place for it...

