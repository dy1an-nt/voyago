# SSH Access

- Host: 18.221.127.14
- User: ubuntu
- Key: sciberdragonkey.pem (ask a maintainer — no longer in the repository)

> **The key that used to live here was committed, so treat it as compromised.**
> It is still recoverable from git history and from every existing clone, and
> removing it from the working tree did not change that. It must be rotated in
> the EC2 console, after which the GitHub Actions `EC2_SSH_KEY` secret needs the
> new key or deploys will fail. Until that happens, anyone who has ever cloned
> this repository can reach the server.

## Handling the PEM File

The private key is distributed out of band and is git-ignored (`*.pem`), so it
must never be committed again. Before you can use it to connect, you must
restrict its file permissions. SSH refuses to use a key that other users on
your computer could read, so this step is crucial, connecting will fail
without it.

### Step 1 — Locate the key
Save the key somewhere outside the repository — `~/.ssh/` is a good home — and
use that full path in the commands below.

### Step 2 — Set the permissions 

**macOS / Linux:**
```bash
chmod 400 /<PATH>/<TO>/sciberdragonkey.pem
```
This makes the key readable only by you.

**Windows (WSL):**
Use WSL (Windows Subsystem for Linux) and run the same command from inside it:
```bash
chmod 400 /<PATH>/<TO>/sciberdragonkey.pem
```
Important: copy the key into your WSL home folder (`~/`) first. `chmod` does not
reliably apply to files on the mounted Windows drive (`/mnt/c/...`), and SSH
will still reject the key if the permissions don't stick.

### Step 3 — Connect
```bash
ssh -i /<PATH>/<TO>/sciberdragonkey.pem ubuntu@18.221.127.14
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
alias connect="ssh -i /<PATH>/<TO>/sciberdragonkey.pem ubuntu@18.221.127.14"
```

This allows you to SSH into our server with keyword `connect`, feel free to change it to whatever.
##### ***please replace `<PATH>/<TO>` with the actual path to the `.pem` file, `~/` is not a bad place for it...

