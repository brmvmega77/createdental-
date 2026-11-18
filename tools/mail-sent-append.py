"""Save site-generated mail to orders@createdental.io; credentials use stdin only."""
import base64
import email.policy
import email.parser
import imaplib
import json
import re
import ssl
import sys


def sent_folder(connection):
    status, rows = connection.list()
    if status != 'OK':
        raise RuntimeError('mailbox_unavailable')
    fallback = None
    for row in rows or []:
        if not isinstance(row, bytes):
            continue
        match = re.fullmatch(rb'\(([^)]*)\)\s+(?:NIL|"(?:[^"\\]|\\.)*")\s+("(?:[^"\\]|\\.)*"|[^\r\n ]+)', row)
        if not match:
            continue
        flags, folder = match.groups()
        if b'\\sent' in flags.lower().split():
            return folder
        if folder.strip(b'"').lower() in (b'sent', b'inbox.sent'):
            fallback = folder
    if fallback:
        return fallback
    raise RuntimeError('sent_folder_missing')


def save_copy(data, client_factory=imaplib.IMAP4_SSL):
    password = data.get('password')
    if not isinstance(password, str) or not 8 <= len(password) <= 128 or re.search(r'\s', password):
        raise ValueError('invalid_password')
    connection = client_factory('imap.yandex.ru', 993, ssl_context=ssl.create_default_context(), timeout=15)
    try:
        if connection.login('orders@createdental.io', password)[0] != 'OK':
            raise RuntimeError('authentication_failed')
        folder = sent_folder(connection)
        if connection.select(folder, readonly=True)[0] != 'OK':
            raise RuntimeError('sent_folder_unavailable')
        if data.get('action') == 'check':
            return {'ok': True}
        raw = base64.b64decode(data.get('raw', ''), validate=True)
        if not raw or len(raw) > 1024 * 1024:
            raise ValueError('invalid_message')
        headers = email.parser.BytesHeaderParser(policy=email.policy.default).parsebytes(raw)
        message_id = str(headers.get('Message-ID', ''))
        if str(headers.get('From', '')).lower() != 'orders@createdental.io' or not re.fullmatch(r'<[a-zA-Z0-9-]+@createdental\.io>', message_id):
            raise ValueError('invalid_message_identity')
        status, found = connection.uid('SEARCH', None, 'HEADER', 'Message-ID', '"' + message_id + '"')
        if status != 'OK':
            raise RuntimeError('deduplication_failed')
        if any(item.strip() for item in found or [] if isinstance(item, bytes)):
            return {'ok': True, 'alreadySaved': True}
        if connection.append(folder, r'\Seen', None, raw)[0] != 'OK':
            raise RuntimeError('append_failed')
        return {'ok': True}
    finally:
        try:
            connection.logout()
        except Exception:
            pass


if __name__ == '__main__':
    try:
        payload = json.loads(sys.stdin.buffer.read(1500000))
        print(json.dumps(save_copy(payload)))
    except Exception:
        # Provider errors can include account details. Never echo them or stdin.
        print(json.dumps({'ok': False, 'error': 'sent_mail_connection_failed'}))
        sys.exit(1)
