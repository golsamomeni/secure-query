"""Access rules. One SQL form (used for retrieval) and one plain-Python
reference form (used by tests and the eval to cross-check the SQL)."""
from sqlalchemy import and_, or_

from .models import Document, User


def acl_filter(user: User):
    """SQL predicate: a document is visible iff clearance is high enough AND it is
    company-wide or in one of the user's departments (admins skip the department check)."""
    conds = [Document.min_clearance <= user.clearance]
    if user.role != "admin":
        conds.append(or_(Document.department.is_(None), Document.department.in_(user.departments or [])))
    return and_(*conds)


def can_access(user: User, doc: Document) -> bool:
    if user.clearance < doc.min_clearance:
        return False
    return user.role == "admin" or doc.department is None or doc.department in (user.departments or [])
